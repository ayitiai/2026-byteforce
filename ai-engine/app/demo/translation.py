"""Haitian Creole ↔ French translation through the OpenAI API (optional).

Used only for: the Creole question → French (corpus search), and the validated
French answer → Creole. No identity, no document and no corpus passage is sent.
The key stays in the AI Engine environment and is never logged. Any failure
returns None: callers fall back to the local model.
"""

from __future__ import annotations

import json
import logging
import os

import httpx

logger = logging.getLogger(__name__)

OPENAI_URL = "https://api.openai.com/v1/chat/completions"
DEFAULT_MODEL = "gpt-5.4-mini-2026-03-17"

SCHEMA = {
    "name": "translation",
    "strict": True,
    "schema": {
        "type": "object",
        "properties": {"translation": {"type": "string"}},
        "required": ["translation"],
        "additionalProperties": False,
    },
}
TO_FRENCH = (
    "Tu traduis fidèlement une question juridique du créole haïtien (kreyòl ayisyen) vers le français. "
    "Ne réponds pas à la question, n'ajoute rien, conserve les nombres et les numéros d'articles."
)
TO_CREOLE = (
    "Tu traduis fidèlement un texte juridique du français vers le créole haïtien (kreyòl ayisyen), "
    "dans une orthographe standard. N'ajoute ni ne retire aucune information. Conserve exactement les "
    "marqueurs de sources comme [1] ou [1, 2] et tous les nombres (articles, âges, durées, montants). "
    "Garde les noms de textes officiels reconnaissables (par exemple « Konstitisyon 1987 », « Kòd penal 2020 »)."
)


class OpenAITranslator:
    def __init__(self, api_key: str, model: str = DEFAULT_MODEL, timeout_seconds: float = 45.0) -> None:
        self._api_key = api_key
        self._model = model
        self._timeout = timeout_seconds

    @classmethod
    def from_env(cls) -> "OpenAITranslator | None":
        key = os.getenv("OPENAI_API_KEY", "").strip()
        if not key:
            return None
        return cls(key, os.getenv("OPENAI_TRANSLATION_MODEL", DEFAULT_MODEL),
                   float(os.getenv("OPENAI_TIMEOUT_SECONDS", "45")))

    @property
    def model(self) -> str:
        return self._model

    async def to_french(self, text: str) -> str | None:
        return await self._translate(TO_FRENCH, text)

    async def to_creole(self, text: str) -> str | None:
        return await self._translate(TO_CREOLE, text)

    async def _translate(self, instructions: str, text: str) -> str | None:
        payload = {
            "model": self._model,
            "messages": [{"role": "system", "content": instructions}, {"role": "user", "content": text}],
            "response_format": {"type": "json_schema", "json_schema": SCHEMA},
            "max_completion_tokens": 2000,
            "store": False,
        }
        try:
            async with httpx.AsyncClient(timeout=self._timeout) as client:
                response = await client.post(
                    OPENAI_URL, json=payload, headers={"Authorization": f"Bearer {self._api_key}"},
                )
        except httpx.HTTPError as exc:
            logger.warning("openai_translation_unreachable error=%s", type(exc).__name__)
            return None
        if response.status_code != 200:
            # Status only: the body may echo request details.
            logger.warning("openai_translation_failed status=%s", response.status_code)
            return None
        try:
            choice = response.json()["choices"][0]
            if choice.get("finish_reason") != "stop":
                logger.warning("openai_translation_incomplete reason=%s", choice.get("finish_reason"))
                return None
            translation = str(json.loads(choice["message"]["content"])["translation"]).strip()
        except (KeyError, IndexError, TypeError, ValueError):
            logger.warning("openai_translation_bad_payload")
            return None
        return translation or None
