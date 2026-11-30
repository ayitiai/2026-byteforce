# AI.3 — Hybrid Reciprocal Rank Fusion

The dense and lexical channels are retrieved independently after applying identical source/chunk eligibility predicates in SQL. Each returns at most `min(4 * top_k, 100)` candidates. RRF merges on stable `chunk_id`:

```text
RRF(d) = sum over rankings i of 1 / (60 + rank_i(d))
```

The constant starts at 60. Raw cosine distances and PostgreSQL `ts_rank_cd` scores are never added together. The hybrid result retains each channel rank, RRF score, and final rank. Ties are broken by `chunk_id`; each chunk appears at most once. Dense and lexical rankings are returned alongside the hybrid ranking for later evaluation.

Unit tests check exact RRF scores, channel ranks, stable tie ordering, and duplicate removal. PostgreSQL integration tests exercise both real channels and verify that rows failing verification, current-law, or review gates do not appear, even when synthetic vectors exist for those rows.

The observed corpus is empty, so no production relevance or ranking benefit can be inferred from the synthetic fixtures.
