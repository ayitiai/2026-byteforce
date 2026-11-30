# AI.3 — Retrieval Evaluation Report

**Evaluation status:** technical fixture results only; no legally reviewed evaluation was possible.

## Evaluation data

The local AI.2B.5 test database's public `legal_source`, `legal_source_chunk`, and `legal_chunk_embeddings` tables were empty before the tests. The repository's existing evaluation dataset contains 15 prepared cases; all 15 remain pending human/legal validation, so none is eligible for legal quality scoring.

For integration mechanics only, tests created temporary tables in a unique disposable schema in `juripredict_ai2b5_test`. They inserted three fabricated passages in Haitian Creole, French, and English and five deliberately ineligible synthetic records (unverified, repealed, extraction pending, chunk review pending, and RAG disabled). Each positive language fixture was given one relevant chunk label for its matching synthetic query. These are not real legal texts, verified sources, or approved metadata.

## Synthetic mechanics metrics

Opt-in integration command:

```powershell
$env:AI_ENGINE_RUN_RETRIEVAL_DB_TESTS = 'true'
$env:AI_ENGINE_EMBEDDING_MODEL_REVISION = 'fd1525a9fd15316a2d503bf26ab031a61d056e98'
$env:AI_ENGINE_EMBEDDING_CACHE_DIR = '<existing local Hugging Face cache>'
python -m unittest tests.test_retrieval_postgres_integration -v
```

Latest observed three-query run:

| Metric | Mean / result | Interpretation |
|---|---:|---|
| Recall@5 | 1.000 | The one labeled matching synthetic passage appeared in the top five for each of three test languages. |
| Precision@5 | 0.200 | One synthetic relevant passage per query divided by cutoff 5. |
| MRR | 1.000 | Each single synthetic label ranked first for its matching query. |
| nDCG@5 | 1.000 | Single relevant synthetic label ranked first in each case. |
| Duplicate passage rate | 0.000 | RRF returned each chunk ID once. |
| Query embedding, warm average | 30.718 ms | CPU inference after the model had loaded. |
| Exact pgvector query average | 46.243 ms | Three-row synthetic dataset, including schema/eligibility reads. |
| Lexical query average | 42.028 ms | Three-row synthetic dataset, including schema/eligibility reads. |
| RRF average | 0.027 ms | Three-row candidate set. |
| Total retrieval, warm average | 119.946 ms | Mean of the three same-language synthetic requests; host-specific, not an SLA. |

The first request also loads the model lazily. The final full-suite run observed 4,616 ms total (4,349 ms embedding) for that first request on this host, including model loading; it is not included in the warm averages above. Results are from a tiny local fixture and do not predict corpus-scale latency or legal relevance.

The test also confirmed: exact cosine retrieval uses the real pgvector type/operator; real pinned E5 query vectors are generated; French, English, and Haitian query paths run; exact article/phrase text is searchable; ineligible records are omitted in SQL despite having synthetic vectors; a source-type filter with no matches returns zero eligible documents/passages; and public-schema retrieval refuses to run when required metadata columns are missing.

## Quality limits

- These metrics test code paths, not legal search quality.
- No benchmark question or source is described as legally validated.
- No retrieval is run on the prepared legal corpus because eligibility metadata is incomplete and the database contains no corpus rows.
- Cross-language behavior was exercised with matching synthetic labels only; it does not validate translation coverage or Haitian Creole semantics.
- Current French GIN index is not used by the language-specific dynamic `to_tsvector` query; performance needs a later schema design and representative measurement.
