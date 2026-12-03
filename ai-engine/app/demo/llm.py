"""Minimal client for a local Ollama server (chat API with JSON-schema output)."""

from __future__ import annotations

import json
import logging

import httpx

logger = logging.getLogger(__name__)


class LLMUnavailable(RuntimeError):
    pass


class OllamaClient:
    def __init__(self, base_url: str, model: str, timeout_seconds: int, keep_alive: str = "30m",
                 temperature: float = 0.1) -> None:
        self._base_url = base_url
        self._model = model
        self._timeout = timeout_seconds
        self._temperature = temperature
        # Keeps the model resident between questions (Ollama unloads it after 5 min by default).
        self._keep_alive = keep_alive

    @property
    def model(self) -> str:
        return self._model

    @property
    def temperature(self) -> float:
        return self._temperature

    def configure(self, *, model: str | None = None, temperature: float | None = None) -> None:
        """Runtime change from the admin API (validated by the caller)."""
        if model is not None:
            self._model = model
        if temperature is not None:
            self._temperature = temperature

    async def installed_models(self) -> list[dict]:
        """Models pulled in the local Ollama, with the ones currently loaded in memory."""
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                tags = await client.get(f"{self._base_url}/api/tags")
                loaded = await client.get(f"{self._base_url}/api/ps")
        except httpx.HTTPError as exc:
            raise LLMUnavailable("Local LLM is unreachable") from exc
        if tags.status_code != 200:
            raise LLMUnavailable(f"Local LLM returned HTTP {tags.status_code}")
        in_memory = {m.get("name") for m in (loaded.json().get("models", []) if loaded.status_code == 200 else [])}
        return [
            {
                "name": m.get("name"),
                "size_bytes": m.get("size"),
                "parameter_size": (m.get("details") or {}).get("parameter_size"),
                "quantization": (m.get("details") or {}).get("quantization_level"),
                "family": (m.get("details") or {}).get("family"),
                "loaded": m.get("name") in in_memory,
            }
            for m in tags.json().get("models", [])
        ]

    async def generate_json(self, *, system: str, user: str, schema: dict, max_tokens: int = 1000) -> dict:
        payload = {
            "model": self._model,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            "format": schema,
            "stream": False,
            "keep_alive": self._keep_alive,
            "options": {"temperature": self._temperature, "num_ctx": 4096, "num_predict": max_tokens},
        }
        try:
            async with httpx.AsyncClient(timeout=self._timeout) as client:
                response = await client.post(f"{self._base_url}/api/chat", json=payload)
        except httpx.HTTPError as exc:
            raise LLMUnavailable("Local LLM is unreachable") from exc
        if response.status_code != 200:
            raise LLMUnavailable(f"Local LLM returned HTTP {response.status_code}")
        try:
            body = response.json()
            content = body["message"]["content"]
        except (KeyError, ValueError, TypeError) as exc:
            raise LLMUnavailable("Local LLM returned an unexpected payload") from exc
        logger.info(
            "ollama_call load_ms=%.0f prompt_tokens=%s prompt_ms=%.0f output_tokens=%s output_ms=%.0f",
            body.get("load_duration", 0) / 1e6, body.get("prompt_eval_count"), body.get("prompt_eval_duration", 0) / 1e6,
            body.get("eval_count"), body.get("eval_duration", 0) / 1e6,
        )
        if body.get("done_reason") == "length":
            raise LLMUnavailable("Local LLM output was truncated (max tokens reached)")
        try:
            return json.loads(content)
        except ValueError as exc:
            raise LLMUnavailable("Local LLM returned malformed JSON") from exc

    async def unload(self, model: str) -> None:
        """Frees the memory of a model no longer in use (several resident models
        saturate a CPU-only machine and make every call time out)."""
        try:
            async with httpx.AsyncClient(timeout=30) as client:
                await client.post(f"{self._base_url}/api/generate", json={"model": model, "keep_alive": 0})
        except httpx.HTTPError:
            logger.warning("ollama_unload_failed model=%s", model)

    async def warm_up(self) -> bool:
        """Loads the model into memory so the first jury question does not pay the load time."""
        try:
            async with httpx.AsyncClient(timeout=self._timeout) as client:
                response = await client.post(
                    f"{self._base_url}/api/generate",
                    json={"model": self._model, "prompt": "", "keep_alive": self._keep_alive},
                )
        except httpx.HTTPError:
            return False
        return response.status_code == 200
