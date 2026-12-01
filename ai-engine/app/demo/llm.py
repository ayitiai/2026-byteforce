"""Minimal client for a local Ollama server (chat API with JSON-schema output)."""

from __future__ import annotations

import json

import httpx


class LLMUnavailable(RuntimeError):
    pass


class OllamaClient:
    def __init__(self, base_url: str, model: str, timeout_seconds: int) -> None:
        self._base_url = base_url
        self._model = model
        self._timeout = timeout_seconds

    @property
    def model(self) -> str:
        return self._model

    async def generate_json(self, *, system: str, user: str, schema: dict, max_tokens: int = 1000) -> dict:
        payload = {
            "model": self._model,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            "format": schema,
            "stream": False,
            "options": {"temperature": 0.1, "num_ctx": 4096, "num_predict": max_tokens},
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
        if body.get("done_reason") == "length":
            raise LLMUnavailable("Local LLM output was truncated (max tokens reached)")
        try:
            return json.loads(content)
        except ValueError as exc:
            raise LLMUnavailable("Local LLM returned malformed JSON") from exc
