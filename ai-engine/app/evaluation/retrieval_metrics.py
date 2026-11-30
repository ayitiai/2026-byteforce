from math import log2


def recall_at_k(ranked_ids: list[str], relevant_ids: set[str], k: int) -> float:
    _validate(relevant_ids, k)
    return len(set(ranked_ids[:k]) & relevant_ids) / len(relevant_ids)


def precision_at_k(ranked_ids: list[str], relevant_ids: set[str], k: int) -> float:
    _validate(relevant_ids, k)
    return len(set(ranked_ids[:k]) & relevant_ids) / k


def reciprocal_rank(ranked_ids: list[str], relevant_ids: set[str]) -> float:
    _validate(relevant_ids, 1)
    for rank, item_id in enumerate(ranked_ids, start=1):
        if item_id in relevant_ids:
            return 1.0 / rank
    return 0.0


def duplicate_passage_rate(ranked_ids: list[str]) -> float:
    if not ranked_ids:
        return 0.0
    return (len(ranked_ids) - len(set(ranked_ids))) / len(ranked_ids)


def ndcg_at_k(ranked_ids: list[str], relevant_ids: set[str], k: int) -> float:
    _validate(relevant_ids, k)
    dcg = sum(1.0 / log2(rank + 1) for rank, item_id in enumerate(ranked_ids[:k], start=1) if item_id in relevant_ids)
    ideal_hits = min(len(relevant_ids), k)
    ideal = sum(1.0 / log2(rank + 1) for rank in range(1, ideal_hits + 1))
    return dcg / ideal


def eligible_evaluation_cases(dataset: list[dict]) -> tuple[list[dict], int]:
    """Only human-validated examples with resolved chunk labels may score retrieval."""
    eligible: list[dict] = []
    pending = 0
    for row in dataset:
        if (
            row.get("human_review_status") == "validated"
            and row.get("legal_applicability_status") == "assessed"
            and row.get("dataset_split") in {"development", "validation", "test"}
            and isinstance(row.get("relevant_chunk_ids"), list)
            and bool(row["relevant_chunk_ids"])
        ):
            eligible.append(row)
        else:
            pending += 1
    return eligible, pending


def _validate(relevant_ids: set[str], k: int) -> None:
    if not relevant_ids:
        raise ValueError("At least one human-validated relevant chunk is required")
    if k < 1:
        raise ValueError("k must be positive")
