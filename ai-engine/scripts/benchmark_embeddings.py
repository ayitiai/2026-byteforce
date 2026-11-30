"""Opt-in benchmark for the pinned local E5 model; prints metrics, never input text."""

from __future__ import annotations

import json
import os
import statistics
import sys
import time
from pathlib import Path

import psutil

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.embedding.multilingual_e5_small import MODEL_ID, MultilingualE5SmallProvider


def percentile(values: list[float], fraction: float) -> float:
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, max(0, int((len(ordered) - 1) * fraction + 0.999999)))]


def main() -> int:
    if os.getenv("AI_ENGINE_RUN_REAL_MODEL_TESTS", "false").lower() != "true":
        raise SystemExit("Set AI_ENGINE_RUN_REAL_MODEL_TESTS=true after model download authorization")
    model_id = os.getenv("AI_ENGINE_EMBEDDING_MODEL_ID", "")
    revision = os.getenv("AI_ENGINE_EMBEDDING_MODEL_REVISION", "")
    cache_dir = os.getenv("AI_ENGINE_EMBEDDING_CACHE_DIR", "")
    if not (model_id and revision and cache_dir):
        raise SystemExit("Set explicit model id, immutable revision, and local cache directory")

    process = psutil.Process()
    rss_before = process.memory_info().rss
    started = time.perf_counter()
    provider = MultilingualE5SmallProvider.from_local_cache(
        model_id=model_id, model_revision=revision, cache_dir=Path(cache_dir), batch_size=8
    )
    load_seconds = time.perf_counter() - started
    rss_loaded = process.memory_info().rss
    peak_rss = rss_loaded

    texts = [
        "Bonjou, kijan ou ye jodi a?",
        "Bonjour, comment allez-vous aujourd'hui ?",
        "Hello, how are you today?",
    ]
    query_latencies = []
    for text in texts * 10:
        started = time.perf_counter()
        provider.embed_query(text)
        query_latencies.append(time.perf_counter() - started)
        peak_rss = max(peak_rss, process.memory_info().rss)

    started = time.perf_counter()
    vectors = provider.embed_documents(texts * 8)
    batch_seconds = time.perf_counter() - started
    peak_rss = max(peak_rss, process.memory_info().rss)
    print(json.dumps({
        "model_id": MODEL_ID,
        "model_revision": provider.model_revision,
        "dimension": provider.dimension,
        "device": "cpu",
        "config_checksum": provider.config_checksum,
        "load_seconds": load_seconds,
        "rss_before_bytes": rss_before,
        "rss_after_load_bytes": rss_loaded,
        "rss_peak_sampled_bytes": peak_rss,
        "single_query_mean_seconds": statistics.mean(query_latencies),
        "single_query_p95_seconds": percentile(query_latencies, 0.95),
        "single_query_samples": len(query_latencies),
        "batch_size": len(texts) * 8,
        "batch_seconds": batch_seconds,
        "batch_vectors_per_second": len(vectors) / batch_seconds,
    }, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
