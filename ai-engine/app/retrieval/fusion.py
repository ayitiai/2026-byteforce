from collections.abc import Sequence


def reciprocal_rank_fusion_many(
    rankings: Sequence[Sequence[dict]], *, constant: int = 60, limit: int,
    weights: Sequence[float] | None = None,
) -> list[dict]:
    """Fuse independently ranked query lists without flattening their rank positions."""
    if constant < 1 or limit < 1:
        raise ValueError("constant and limit must be positive")
    if weights is not None and (len(weights) != len(rankings) or any(weight < 0 for weight in weights)):
        raise ValueError("weights must be non-negative and match the number of rankings")
    merged: dict[str, dict] = {}
    for query_index, ranking in enumerate(rankings):
        weight = weights[query_index] if weights is not None else 1.0
        for rank, row in enumerate(ranking, start=1):
            item = merged.setdefault(row["chunk_id"], {**row, "rrf_score": 0.0})
            item["rrf_score"] += weight / (constant + rank)
    ranked = sorted(merged.values(), key=lambda item: (-item["rrf_score"], item["chunk_id"]))[:limit]
    for final_rank, item in enumerate(ranked, start=1):
        item["final_rank"] = final_rank
    return ranked


def reciprocal_rank_fusion(
    dense: Sequence[dict], lexical: Sequence[dict], *, constant: int = 60, limit: int
) -> list[dict]:
    if constant < 1 or limit < 1:
        raise ValueError("constant and limit must be positive")
    merged: dict[str, dict] = {}
    for rank, row in enumerate(dense, start=1):
        item = merged.setdefault(row["chunk_id"], {**row, "vector_rank": None, "lexical_rank": None, "rrf_score": 0.0})
        item["vector_rank"] = rank
        item["rrf_score"] += 1.0 / (constant + rank)
    for rank, row in enumerate(lexical, start=1):
        item = merged.setdefault(row["chunk_id"], {**row, "vector_rank": None, "lexical_rank": None, "rrf_score": 0.0})
        item["lexical_rank"] = rank
        item["rrf_score"] += 1.0 / (constant + rank)
        for key, value in row.items():
            if key not in {"vector_rank", "lexical_rank", "rrf_score"}:
                item[key] = value
    ranked = sorted(merged.values(), key=lambda item: (-item["rrf_score"], item["chunk_id"]))[:limit]
    for final_rank, item in enumerate(ranked, start=1):
        item["final_rank"] = final_rank
    return ranked
