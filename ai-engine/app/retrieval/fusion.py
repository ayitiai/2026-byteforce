from collections.abc import Sequence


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
