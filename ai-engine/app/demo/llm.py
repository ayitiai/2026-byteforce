"""Minimal client for a local Ollama server (chat API with JSON-schema output)."""

from __future__ import annotations

import json
import logging
import re
import time

import httpx

logger = logging.getLogger(__name__)


class LLMUnavailable(RuntimeError):
    pass


_ESCAPES = {'"': '"', "\\": "\\", "/": "/", "b": "\b", "f": "\f", "n": "\n", "r": "\r", "t": "\t"}


class AnswerTextExtractor:
    """Incrementally decodes the string value of the "answer" key from a JSON
    object received in arbitrary fragments (escapes may be split across them).

    Only that value is ever emitted: the other fields (sources, flags) never
    reach the provisional stream.
    """

    _KEY = re.compile(r'"answer"\s*:\s*"')

    def __init__(self) -> None:
        self._buffer = ""
        self._position: int | None = None  # index of the next undecoded char of the value
        self._done = False

    def feed(self, fragment: str) -> str:
        if self._done:
            return ""
        self._buffer += fragment
        if self._position is None:
            match = self._KEY.search(self._buffer)
            if match is None:
                return ""
            self._position = match.end()
        out: list[str] = []
        i = self._position
        while i < len(self._buffer):
            char = self._buffer[i]
            if char == '"':
                self._done = True
                i += 1
                break
            if char != "\\":
                out.append(char)
                i += 1
                continue
            if i + 1 >= len(self._buffer):
                break  # escape split across fragments: wait for the next one
            code = self._buffer[i + 1]
            if code == "u":
                if i + 6 > len(self._buffer):
                    break
                try:
                    out.append(chr(int(self._buffer[i + 2:i + 6], 16)))
                except ValueError:
                    pass
                i += 6
                continue
            out.append(_ESCAPES.get(code, code))
            i += 2
        self._position = i
        return "".join(out)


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

    async def stream_json(self, *, system: str, user: str, schema: dict, on_answer_text, max_tokens: int = 1000) -> dict:
        """Same contract as generate_json, but streams the generation.

        While the model writes its JSON object, the decoded text of the
        "answer" field is passed to ``on_answer_text`` as it arrives
        (provisional: the caller still validates the complete object). Returns
        the parsed object; raises LLMUnavailable exactly like generate_json.
        """
        payload = {
            "model": self._model,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            "format": schema,
            "stream": True,
            "keep_alive": self._keep_alive,
            "options": {"temperature": self._temperature, "num_ctx": 4096, "num_predict": max_tokens},
        }
        extractor = AnswerTextExtractor()
        content: list[str] = []
        final: dict = {}
        started = time.perf_counter()
        first_token_ms = None
        try:
            async with httpx.AsyncClient(timeout=self._timeout) as client:
                async with client.stream("POST", f"{self._base_url}/api/chat", json=payload) as response:
                    if response.status_code != 200:
                        raise LLMUnavailable(f"Local LLM returned HTTP {response.status_code}")
                    async for line in response.aiter_lines():
                        if not line.strip():
                            continue
                        try:
                            chunk = json.loads(line)
                        except ValueError as exc:
                            raise LLMUnavailable("Local LLM returned an unexpected payload") from exc
                        if chunk.get("error"):
                            raise LLMUnavailable("Local LLM reported an error")
                        piece = (chunk.get("message") or {}).get("content", "")
                        if piece:
                            if first_token_ms is None:
                                first_token_ms = (time.perf_counter() - started) * 1000
                            content.append(piece)
                            text = extractor.feed(piece)
                            if text:
                                await on_answer_text(text)
                        if chunk.get("done"):
                            final = chunk
                            break
        except httpx.HTTPError as exc:
            raise LLMUnavailable("Local LLM is unreachable") from exc
        if not final:
            raise LLMUnavailable("Local LLM stream ended before completion")
        logger.info(
            "ollama_stream first_token_ms=%s load_ms=%.0f prompt_tokens=%s prompt_ms=%.0f output_tokens=%s output_ms=%.0f",
            None if first_token_ms is None else round(first_token_ms), final.get("load_duration", 0) / 1e6,
            final.get("prompt_eval_count"), final.get("prompt_eval_duration", 0) / 1e6,
            final.get("eval_count"), final.get("eval_duration", 0) / 1e6,
        )
        if final.get("done_reason") == "length":
            raise LLMUnavailable("Local LLM output was truncated (max tokens reached)")
        try:
            return json.loads("".join(content))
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
