from dataclasses import dataclass
import os


@dataclass(frozen=True)
class Settings:
    service_token: str
    max_pdf_bytes: int = 52_428_800
    max_pdf_pages: int = 500
    log_level: str = "INFO"
    embedding_model_id: str = ""
    embedding_model_revision: str = ""
    embedding_cache_dir: str = ""
    embedding_batch_size: int = 8
    embedding_max_concurrency: int = 1
    database_url: str = ""
    retrieval_max_top_k: int = 50
    retrieval_timeout_seconds: int = 5
    retrieval_rrf_constant: int = 60

    @classmethod
    def from_env(cls) -> "Settings":
        token = os.getenv("AI_ENGINE_SERVICE_TOKEN", "")
        if token and len(token) < 32:
            raise ValueError("AI_ENGINE_SERVICE_TOKEN must contain at least 32 characters")
        return cls(
            service_token=token,
            max_pdf_bytes=_positive_int("AI_ENGINE_MAX_PDF_BYTES", 52_428_800),
            max_pdf_pages=_positive_int("AI_ENGINE_MAX_PDF_PAGES", 500),
            log_level=os.getenv("AI_ENGINE_LOG_LEVEL", "INFO").upper(),
            embedding_model_id=os.getenv("AI_ENGINE_EMBEDDING_MODEL_ID", ""),
            embedding_model_revision=os.getenv("AI_ENGINE_EMBEDDING_MODEL_REVISION", ""),
            embedding_cache_dir=os.getenv("AI_ENGINE_EMBEDDING_CACHE_DIR", ""),
            embedding_batch_size=_positive_int("AI_ENGINE_EMBEDDING_BATCH_SIZE", 8),
            embedding_max_concurrency=_positive_int("AI_ENGINE_EMBEDDING_MAX_CONCURRENCY", 1),
            database_url=os.getenv("AI_ENGINE_DATABASE_URL", ""),
            retrieval_max_top_k=_bounded_int("AI_ENGINE_RETRIEVAL_MAX_TOP_K", 50, 1, 50),
            retrieval_timeout_seconds=_bounded_int("AI_ENGINE_RETRIEVAL_TIMEOUT_SECONDS", 5, 1, 30),
            retrieval_rrf_constant=_bounded_int("AI_ENGINE_RETRIEVAL_RRF_CONSTANT", 60, 1, 2000),
        )


def _positive_int(name: str, default: int) -> int:
    raw = os.getenv(name)
    if raw is None:
        return default
    try:
        value = int(raw)
    except ValueError as exc:
        raise ValueError(f"{name} must be a positive integer") from exc
    if value < 1:
        raise ValueError(f"{name} must be a positive integer")
    return value


def _bounded_int(name: str, default: int, minimum: int, maximum: int) -> int:
    value = _positive_int(name, default)
    if not minimum <= value <= maximum:
        raise ValueError(f"{name} must be between {minimum} and {maximum}")
    return value
