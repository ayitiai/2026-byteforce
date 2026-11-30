from collections.abc import Sequence
from hashlib import sha256
from math import isfinite
from pathlib import Path
from typing import Protocol

from app.embedding.provider import EmbeddingProvider

MODEL_ID = "intfloat/multilingual-e5-small"
APPROVED_MODEL_REVISION = "fd1525a9fd15316a2d503bf26ab031a61d056e98"
PREPROCESSING_VERSION = "e5-prefix-normalize-v1"


class EmbeddingProviderNotReady(RuntimeError):
    pass


class SentenceEncoder(Protocol):
    tokenizer: object
    max_seq_length: int

    def get_sentence_embedding_dimension(self) -> int: ...
    def get_embedding_dimension(self) -> int: ...

    def encode(self, sentences, **kwargs): ...


class MultilingualE5SmallProvider(EmbeddingProvider):
    """E5-small adapter. The model must already exist in the local cache.

    This adapter never downloads weights. Load an encoder explicitly or call
    ``from_local_cache`` with an immutable model revision and sufficient RAM.
    """

    def __init__(
        self,
        encoder: SentenceEncoder,
        *,
        model_id: str,
        model_revision: str,
        dimension: int = 384,
        max_sequence_length: int = 512,
        batch_size: int = 32,
    ) -> None:
        if model_id != MODEL_ID:
            raise ValueError(f"This adapter only supports the explicit model id {MODEL_ID}")
        if model_revision != APPROVED_MODEL_REVISION:
            raise ValueError("Unexpected model revision; use the approved immutable E5 revision")
        if dimension < 1 or batch_size < 1 or max_sequence_length < 1:
            raise ValueError("dimension, max_sequence_length, and batch_size must be positive")
        if int(encoder.max_seq_length) != max_sequence_length:
            raise ValueError("Configured maximum sequence length differs from the loaded model")
        self._model_id = model_id
        self._encoder = encoder
        self._model_revision = model_revision
        self._dimension = dimension
        self._max_sequence_length = max_sequence_length
        self._batch_size = batch_size
        self._config_checksum = "injected-test-encoder"

    @classmethod
    def from_local_cache(
        cls,
        *,
        model_id: str,
        model_revision: str,
        cache_dir: Path,
        dimension: int = 384,
        max_sequence_length: int = 512,
        batch_size: int = 32,
    ) -> "MultilingualE5SmallProvider":
        if model_id != MODEL_ID:
            raise ValueError(f"This adapter only supports the explicit model id {MODEL_ID}")
        if model_revision != APPROVED_MODEL_REVISION:
            raise ValueError("Unexpected model revision; use the approved immutable E5 revision")
        snapshot = cache_dir / "models--intfloat--multilingual-e5-small" / "snapshots" / model_revision
        if not snapshot.is_dir():
            raise EmbeddingProviderNotReady("The pinned model snapshot is missing from the configured local cache")
        required = (
            list(snapshot.rglob("modules.json"))
            and list(snapshot.rglob("config.json"))
            and list(snapshot.rglob("tokenizer_config.json"))
            and (list(snapshot.rglob("model.safetensors")) or list(snapshot.rglob("pytorch_model.bin")))
            and (list(snapshot.rglob("tokenizer.json")) or list(snapshot.rglob("vocab.txt")))
        )
        if not required:
            raise EmbeddingProviderNotReady("The pinned local snapshot is missing model or tokenizer files")
        try:
            from sentence_transformers import SentenceTransformer
        except ImportError as exc:
            raise EmbeddingProviderNotReady(
                "Install the optional sentence-transformers runtime before loading E5"
            ) from exc
        try:
            encoder = SentenceTransformer(
                model_id,
                revision=model_revision,
                local_files_only=True,
                cache_folder=str(cache_dir),
                device="cpu",
                trust_remote_code=False,
            )
        except Exception as exc:
            raise EmbeddingProviderNotReady(
                "The requested E5 revision is not available in the local model cache"
            ) from exc
        dimension_getter = getattr(encoder, "get_embedding_dimension", None)
        if dimension_getter is None:
            dimension_getter = encoder.get_sentence_embedding_dimension
        actual_dimension = int(dimension_getter())
        if actual_dimension != dimension:
            raise EmbeddingProviderNotReady(
                f"Configured dimension {dimension} does not match model dimension {actual_dimension}"
            )
        if int(encoder.max_seq_length) != max_sequence_length:
            raise EmbeddingProviderNotReady(
                f"Configured maximum sequence length {max_sequence_length} does not match model {encoder.max_seq_length}"
            )
        checksum = _config_checksum(snapshot)
        provider = cls(
            encoder,
            model_id=model_id,
            model_revision=model_revision,
            dimension=dimension,
            max_sequence_length=max_sequence_length,
            batch_size=batch_size,
        )
        provider._config_checksum = checksum
        return provider

    @property
    def model_id(self) -> str:
        return self._model_id

    @property
    def model_revision(self) -> str:
        return self._model_revision

    @property
    def dimension(self) -> int:
        return self._dimension

    @property
    def max_sequence_length(self) -> int:
        return self._max_sequence_length

    @property
    def config_checksum(self) -> str:
        return self._config_checksum

    def embed_query(self, text: str) -> list[float]:
        return self._encode([self._prepare(text, "query")])[0]

    def embed_documents(self, texts: Sequence[str]) -> list[list[float]]:
        if not texts:
            raise ValueError("Document batch must not be empty")
        return self._encode([self._prepare(text, "passage") for text in texts])

    def _prepare(self, text: str, kind: str) -> str:
        if not isinstance(text, str) or not text.strip():
            raise ValueError("Embedding text must be a non-empty string")
        prepared = f"{kind}: {text.strip()}"
        token_ids = self._encoder.tokenizer(
            prepared, add_special_tokens=True, truncation=False, verbose=False
        )["input_ids"]
        if hasattr(token_ids, "tolist"):
            token_ids = token_ids.tolist()
        if token_ids and isinstance(token_ids[0], list):
            token_ids = token_ids[0]
        if len(token_ids) > self.max_sequence_length:
            raise ValueError(
                f"Embedding input is {len(token_ids)} tokens; maximum is {self.max_sequence_length}"
            )
        return prepared

    def _encode(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        encoded = self._encoder.encode(
            texts,
            batch_size=self._batch_size,
            convert_to_numpy=True,
            normalize_embeddings=True,
            show_progress_bar=False,
        )
        vectors = encoded.tolist() if hasattr(encoded, "tolist") else encoded
        result = [[float(value) for value in vector] for vector in vectors]
        if (
            len(result) != len(texts)
            or any(len(vector) != self.dimension for vector in result)
            or any(not isfinite(value) for vector in result for value in vector)
            or any(abs(sum(value * value for value in vector) ** 0.5 - 1.0) > 1e-3 for vector in result)
        ):
            raise EmbeddingProviderNotReady("Embedding output count, dimension, finiteness, or normalization violate the contract")
        return result


def _config_checksum(snapshot: Path) -> str:
    digest = sha256()
    files = sorted(
        path for pattern in (
            "config.json", "sentence_bert_config.json", "tokenizer_config.json",
            "special_tokens_map.json", "modules.json",
        )
        for path in snapshot.rglob(pattern)
    )
    if not files:
        raise EmbeddingProviderNotReady("No model or tokenizer configuration files were found")
    for path in files:
        digest.update(path.relative_to(snapshot).as_posix().encode("utf-8"))
        digest.update(path.read_bytes())
    return digest.hexdigest()
