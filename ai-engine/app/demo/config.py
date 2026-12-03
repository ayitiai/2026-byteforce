from dataclasses import dataclass
import os
from urllib.parse import urlsplit

from app.demo import DEMO_MODE_VALUE

LOOPBACK = {"127.0.0.1", "localhost", "::1"}


@dataclass(frozen=True)
class DemoSettings:
    enabled: bool
    database_url: str
    ollama_base_url: str
    ollama_model: str
    ollama_timeout_seconds: int
    top_k: int
    candidates: int
    passage_chars: int
    first_passage_chars: int
    citation_grounding: bool
    ollama_keep_alive: str

    @classmethod
    def from_env(cls) -> "DemoSettings":
        enabled = os.getenv("AI_ENGINE_DEMO_MODE", "") == DEMO_MODE_VALUE
        ollama = os.getenv("AI_ENGINE_OLLAMA_BASE_URL", "http://127.0.0.1:11434").rstrip("/")
        if enabled and urlsplit(ollama).hostname not in LOOPBACK:
            raise ValueError("The demo LLM must run on the local machine (loopback Ollama URL)")
        return cls(
            enabled=enabled,
            database_url=os.getenv("AI_ENGINE_DATABASE_URL", ""),
            ollama_base_url=ollama,
            ollama_model=os.getenv("AI_ENGINE_OLLAMA_MODEL", "qwen2.5:3b"),
            ollama_timeout_seconds=int(os.getenv("AI_ENGINE_OLLAMA_TIMEOUT_SECONDS", "240")),
            top_k=int(os.getenv("AI_ENGINE_DEMO_TOP_K", "4")),
            candidates=int(os.getenv("AI_ENGINE_DEMO_CANDIDATES", "20")),
            passage_chars=int(os.getenv("AI_ENGINE_DEMO_PASSAGE_CHARS", "600")),
            first_passage_chars=int(os.getenv("AI_ENGINE_DEMO_FIRST_PASSAGE_CHARS", "1200")),
            citation_grounding=os.getenv("AI_ENGINE_DEMO_CITATION_GROUNDING", "true").lower() != "false",
            ollama_keep_alive=os.getenv("AI_ENGINE_OLLAMA_KEEP_ALIVE", "30m"),
        )
