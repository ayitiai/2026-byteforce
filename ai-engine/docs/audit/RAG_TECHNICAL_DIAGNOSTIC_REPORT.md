# JuriPredict — RAG Technical Diagnostic Report

**Date:** 2026-11-30
**Scope:** read-only technical audit of the retrieval-augmented generation (RAG) pipeline: Python AI Engine, NestJS retrieval/search paths, legal-corpus artifacts.
**Governance status (unchanged):** `AI_3F_BLOCKED_APPROVAL`. This report is not an implementation authorization. Governance documents 81–92 are untouched.

---

## 1. Method

**Read (source, not executed):**
- `ai-engine/app/**` — every module: ingestion, chunking, document models, embedding, retrieval, fusion, API, config, evaluation, provider stubs
- `backend/src/modules/public-api/**`, `backend/src/modules/legal-source/**` (search repository, importer, splitter, revalidator, contract)
- `backend/src/migrations/*`

**Data inspected read-only:**
- `ai-engine/data/document-artifacts/*/run-20261125/` (quality reports, extracted pages, segmentation files)
- `JuriPredict_RAG_Preparation_Phases_1_5/06_RAG_EVALUATION_DATASET.jsonl`

One in-memory Python analysis was run with `python -I` over the 1987 Constitution extraction. It applied the chunker's own regular expression; no file was written.

**Not done:**
- No tests, builds, servers, database connections, migrations or dependency installs.
- No code, configuration, corpus or artifact was modified.
- Every finding below comes from reading code or data. None was observed at runtime unless stated.

**Classification used:**

| Label | Meaning |
|---|---|
| **CONFIRMED** | Defect proven by code or data |
| **RISK** | Plausible failure that has not been demonstrated |
| **MISSING** | Absent capability |

---

## 2. Current RAG architecture (as implemented)

There are **two independent retrieval paths**. Neither performs RAG end to end.

```text
PATH A — LIVE, public, no authentication
React ─► NestJS POST /api/v1/search, GET /api/v1/articles/:id
          └─► LegalSourceChunkRepository.searchPassages
                PostgreSQL full-text search (french) on legal_source_chunk."searchVector"
                gate = legacy mutable flags: verificationStatus='validated' AND inForce AND dates
                response hard-codes verified: true

PATH B — PRIVATE, not reachable in practice
NestJS RetrievalIntegrationService (not registered in any module)
  └─► FastAPI POST /internal/v1/retrieve (bearer token)
        E5 query embedding ─► pgvector cosine ─┐
        Postgres lexical (tsvector / ILIKE) ───┴─► RRF fusion ─► response
        gate = columns that do not exist in the schema → always 503
  └─► RetrievalEligibilityService (in-memory revalidation, no DB adapter)

GENERATION — /answers, /analyze, /explain
NestJS ─► FastAPI ─► HTTP 503 rag_pipeline_not_ready (deliberate)
Reranker, LLM provider, context builder, citation validator: interfaces or empty packages only
```

**Offline document pipeline (Python CLI):**
- `ingest_pdf`: pypdf extraction in layout mode, SHA-256, page records.
- `approve_extraction_for_chunking`: named reviewer gate.
- `chunk_reviewed_act`: article chunking by regular expression.
- `embed_approved_chunks`: gated E5 embedding.

The pipeline writes JSON artifacts only. Nothing loads them into PostgreSQL. A separate TypeScript importer (`content-splitter.ts`) has its own chunking logic.

---

## 3. Component status

| # | Component | Status | Summary |
|---|---|---|---|
| 1 | PDF ingestion | **Partial** | Validation, hashing and page extraction work. **2 of the 3 legal PDFs have zero native text pages and no OCR exists** (D-04). |
| 2 | Extraction and cleaning | **Broken for quality** | No cleaning stage. Layout-mode text is heavily degraded (D-05). |
| 3 | Legal normalization | **Missing** | No Unicode, whitespace, de-hyphenation or header/footer handling; no normalized-text artifact. |
| 4 | Chunking and metadata | **Defective** | The Python regex mis-numbers sub-articles and misses "Article premier" (D-06). There are two divergent chunkers (D-07). Segmentation artifacts are empty. |
| 5 | Embeddings | **Implemented, isolated** | The E5 adapter is sound: pinned revision, `query:`/`passage:` prefixes, L2 norm, 512-token guard. Embeddings are only produced from Python artifacts that never reach the DB. Over-length passages are rejected (R-03). |
| 6 | Vector search | **Implemented, not runnable** | The SQL is correct in form but blocked by D-01. No checksum binding (D-08). |
| 7 | Lexical and hybrid search | **Implemented, defective** | AND semantics and no index use (D-09). Creole strategy is ineffective (D-10). RRF fusion is correct. |
| 8 | Reranking | **Missing** | `app/reranking/provider.py` is a Protocol only. |
| 9 | Legal eligibility filtering | **Inconsistent** | The live path uses legacy mutable flags (D-03). FastAPI requires non-existent columns (D-01). The NestJS revalidator is correct but has no data (AI.3F). |
| 10 | LLM context construction | **Missing** | No context builder, token budgeting or prompt templates. |
| 11 | Answer generation | **Missing (fail-closed)** | `app/answer_generation/` is empty; endpoints return 503. |
| 12 | Citations and traceability | **Partial** | NestJS checks that cited chunks exist and pass legacy flags, but does not check that the answer is supported by them (D-12). `app/citation_validation/` is empty. |
| — | Evaluation | **Partial** | Metric functions exist. The dataset has 15 questions, all pending review, with 0 labelled relevant chunks. Evaluation is therefore impossible. |

---

## 4. Defects

| ID | Class | Sev. | Location | Current behaviour | Expected behaviour | RAG impact | Proposed fix | Dependencies / authorization |
|---|---|---|---|---|---|---|---|---|
| **D-01** | CONFIRMED | CRITICAL | `ai-engine/app/retrieval/postgres.py` l. 12–41, 98–109 | `REQUIRED_COLUMNS` and `ELIGIBILITY_SQL` require `legal_source.sourceVerificationStatus`, `legalApplicabilityStatus`, `ragEligible` and `legal_source_chunk.extractionReviewStatus`, `chunkReviewStatus`, `ragEligible`. None exists in any migration. `_validate_schema` therefore always raises. | The query targets the real (approved) schema. | `/internal/v1/retrieve` can never return results; dense and hybrid retrieval are unusable. The required columns are also mutable booleans, which contradicts the append-only model (AI.3E 66/67, dossier 81 §5.3). | Rewrite eligibility against the persistence approved in D-01/D-02/D-08, or delegate it entirely to NestJS revalidation and keep only a pre-filter in FastAPI. | AI.3F D-01, D-02, D-08 approved, then D-09 |
| **D-02** | CONFIRMED | CRITICAL | `postgres.py` l. 46–51 vs `backend/src/modules/legal-source/retrieval-eligibility.service.ts` l. 104–107, 125–127 | FastAPI never selects `source_hash` (it is null), returns `page_number` as `NULL::integer`, and maps `legal_status` to `legalApplicabilityStatus` (`'approved'`). The NestJS revalidator requires `source_hash` to equal the provenance SHA-256 and `legal_status === 'in_force'`. | Both services implement the same `legal-retrieval/v1` passage semantics. | Even once D-01 is fixed, NestJS rejects **every** response (`ai_engine_untrusted_retrieval`). | Return `source_sha256`, `document_version`, the real `legal_status` and page bounds from persisted provenance; add a shared contract test fixture used by both services. | Same as D-01 |
| **D-03** | CONFIRMED | HIGH | `backend/src/modules/legal-source/repository/legal-source-chunk.repository.ts` l. 100–104; `backend/src/modules/public-api/public-api.service.ts` l. 54, 116–117, 132, 150, 195–237; `legal-source.service.ts` l. 163–167 | Public, unauthenticated `/search` and `/articles/:id`, plus citation checking, treat `verificationStatus = 'validated'` and `inForce` as proof of verification and return `verified: true`. `verifySource()` sets that flag with a default generic actor `'vérificateur-juridique'`. | Public results are gated by v1 persisted eligibility, or explicitly labelled unverified. | The live path can present unreviewed text as "verified". This contradicts the prohibitions of dossier 81 §5.3. | Short term: stop returning `verified: true` unless a v1 decision exists, or relabel; remove the default actor. Long term: route search through eligibility-checked retrieval. | Public API change → explicit authorization; legal semantics → D-08 |
| **D-04** | CONFIRMED | CRITICAL (corpus) | `ai-engine/data/document-artifacts/*/quality-report.json` | Code pénal 2020: 214/214 pages have no native text. Amendment 2011: 32/32. OCR tools are absent (`tesseract`, `ocrmypdf`, … all `None`). Only the 1987 Constitution (50/50 native pages) is extractable. | Every corpus document has a reviewed text layer. | Two thirds of the target corpus cannot be indexed at all, so no penal-law retrieval is possible. | OCR stage (for example ocrmypdf + Tesseract `fra`) producing a separate artifact, with per-page confidence and mandatory human review. Never overwrite the originals. | Dependency installation authorization; human OCR review; legal provenance review (corpus §6) |
| **D-05** | CONFIRMED | HIGH | `ai-engine/app/ingestion/pdf_pipeline.py` l. 43; no cleaning module | `extract_text(extraction_mode="layout")` output is stored as-is. Measured on the 1987 Constitution: 2,476 runs of 6 or more spaces, 15 hyphenated line breaks. Recognition errors such as "Baiti" (Haïti), "ind,pendante", "Article p mier-1", "t a Ville". The quality report says `native_text_present_quality_not_validated`. | Keep the original text, and produce a normalized text (whitespace, de-hyphenation, Unicode NFC, header/footer removal), each with its own hash. Score the text-layer quality against OCR. | Garbled tokens break lexical search and degrade embeddings; marker noise breaks chunking (D-06); citation excerpts are unreadable. | Add a normalization stage with versioning (`normalizer_version`). Compare the native text layer with an OCR pass and pick per page under review. | Implementation authorization (offline code; no DB) |
| **D-06** | CONFIRMED | HIGH | `ai-engine/app/chunking/legal_chunker.py` l. 6, 43, 46 | The regex `([0-9]+(?:\s*(?:bis\|ter\|quater))?)\b` captures only the leading digits: "Article 12-1" becomes "12", and "Article premier" or "1er" are not matched. On the 1987 Constitution extraction: 428 markers, **262 unique numbers, 80 numbers duplicated, 36 numbers of 1..298 never detected**. `chunk_id` is built from the number. | Grammar covering `premier/1er`, `N-M`, `bis/ter/quater` and roman numerals; uniqueness enforced (fail closed); reconciliation against the expected article list. | Distinct articles get **colliding IDs**, so retrieval and citation point to the wrong article. Missed markers merge articles. | Extend the grammar; reject duplicate IDs; output a coverage report (expected vs found); test on the real extraction. | Implementation authorization (offline code) |
| **D-07** | CONFIRMED | MEDIUM | `legal_chunker.py` vs `backend/src/modules/legal-source/import/content-splitter.ts` l. 3–4; `segmentation.jsonl` files | Two chunkers with different grammars and reference formats (`"12"` vs `"art. 12"`) and different ID schemes (string vs UUID). Python artifacts have no loader into the DB. All three `segmentation.jsonl` files are empty (0 lines). | One canonical segmentation producer; the importer consumes reviewed segmentation artifacts. | The same text yields different citations depending on the path. The reviewed Python pipeline output never reaches retrieval. | Make the Python pipeline canonical (or the reverse) and write an artifact-to-DB importer under the approved schema. | AI.3F D-01/D-02 (importer refactor), then D-09 |
| **D-08** | CONFIRMED | MEDIUM | `postgres.py` l. 54–60; `legal-chunk-embedding.repository.ts` l. 45–48 | The vector query picks one embedding per chunk by model, revision and preprocessing, ordered by `chunker_version`, **without checking `chunk_checksum` against the current content**. | Join on `chunk_checksum = sha256(content)` (and the approved freshness identity). | A stale vector can rank a chunk whose text has changed. | Add the checksum predicate; include `chunker_version` in the filter. | D-07 (AI.3F) for the freshness identity |
| **D-09** | CONFIRMED | MEDIUM | `postgres.py` l. 141–158; `legal-source-chunk.repository.ts` l. 97–107 | FastAPI recomputes `to_tsvector` per row instead of using the indexed `searchVector`, so the GIN index is unused. `ILIKE '%'‖query‖'%'` does not escape `%`/`_`. Both paths use `plainto_tsquery`/`websearch_to_tsquery`, which **AND** every term. | Use the indexed column, escape LIKE input, and fall back to OR/ranked matching for natural-language questions. | Long natural-language questions often return 0 lexical hits; full scans as the corpus grows. | Query on `searchVector`; two-stage lexical (AND, then OR with `ts_rank_cd`); escape wildcards. | Code authorization; no schema change needed |
| **D-10** | CONFIRMED (logic) | MEDIUM | `postgres.py` l. 138, 145–152; `legal-source-chunk.repository.ts` (french only) | For `language="ht"`, lexical search uses the `simple` configuration and requires every Creole token to appear verbatim in **French** text. NestJS always parses queries with the `french` configuration. | Creole queries reach French law through the dense path or a query-translation step; lexical matching does not require Creole tokens in French text. | Lexical recall for Haitian Creole queries is essentially zero. | Drop the all-tokens rule; add a query translation or expansion (ht→fr) step, evaluated on the benchmark. | Code authorization; translation provider data-flow review if external |
| **D-11** | CONFIRMED | INFO (by design) | `postgres.py` l. 82–87 | FastAPI retrieval refuses any database that is not `localhost` and named `*_test`. | Environment-specific allow-list, approved per environment. | Retrieval cannot run anywhere except an isolated test DB. This is intentional, but blocks staging. | Keep it until the AI.3F acceptance; then add an approved configuration mechanism. | AI.3F acceptance; environment authorization |
| **D-12** | CONFIRMED | HIGH | `public-api.service.ts` l. 195–237; `app/citation_validation/` (empty) | Citation checking only verifies that cited chunk IDs exist and pass the legacy flags. It then sets `quote_type: 'direct'`, `excerpt` (the whole chunk) and `verified: true`, whatever the answer says. | Each claim is supported by the cited passage (entailment or quote match); unsupported claims are removed, or the answer abstains. | Hallucinated content attached to a real article would be shown as "verified". | Claim-to-passage support check; quote matching; per-citation support score; abstention when support is insufficient. | After AI.3F acceptance and corpus admission; LLM data-flow review |
| **D-13** | CONFIRMED | LOW | `constitution-haiti-1987/.../quality-report.json` (`source_comparisons`) | The committed artifact contains an absolute personal path (`C:\Users\…\Downloads\…`). | Repository-relative or redacted paths. | Privacy hygiene only. | Redact in a new artifact run. | None beyond normal code review |

### Risks (not demonstrated)

| ID | Sev. | Risk | Evidence | Mitigation |
|---|---|---|---|---|
| R-01 | HIGH | E5-small coverage of Haitian Creole may be weak, so dense retrieval for `ht` queries may underperform. | Not measured; benchmark AI.2 used synthetic text. | Measure ht vs fr Recall@10 on the benchmark before choosing a translation or model strategy. |
| R-02 | MEDIUM | Article-level chunks lose hierarchy context. `structure_context` exists in Python chunks but is absent from the DB, and multi-paragraph articles become one vector. | `legal_chunker.py` l. 44, 58; DB schema | Prepend title/chapter context to passage text; evaluate. |
| R-03 | MEDIUM | Articles over 512 tokens raise `ValueError` and are never embedded, with no sub-chunking. | `multilingual_e5_small.py` l. 170–173 | Paragraph sub-chunks linked to the parent article; retrieve the child, cite the parent. |
| R-04 | MEDIUM | Amended or abrogated provisions: the 1987 text and the 2011 amendment are separate documents with no persisted relationship. Retrieval may return the superseded wording. | Dossier 81 §3.2; amendment not extractable (D-04) | Relationship model (AI.3F D-02/D-08) and a version-aware retrieval filter. |
| R-05 | LOW | No ANN index on `legal_chunk_embeddings`. Exact scan is fine at the current scale (hundreds of chunks), but not at tens of thousands. | Migration `1794879000000` | Add HNSW when chunk count justifies it, with a recall check. |

---

## 5. Missing features

1. OCR pipeline with human review (blocks the penal code and the 2011 amendment).
2. Text normalization stage with versioning.
3. Canonical segmentation artifacts (currently empty) and an artifact→DB importer.
4. Reranker (a cross-encoder, for example multilingual; evaluated before adoption).
5. Context builder: passage selection, token budget, hierarchy context, deduplication, ordering.
6. LLM provider integration (interface only), with a data-flow and privacy review.
7. Answer generation with structured output and abstention.
8. Claim-level citation validation (D-12).
9. A labelled, legally reviewed evaluation dataset and an evaluation harness.
10. Retrieval observability: per-query traces of candidates, ranks and eligibility rejections.

---

## 6. Evaluation benchmark (proposal)

### 6.1 Dataset design

Target: 150–200 questions in the first version, labelled at **chunk level** by R-JUR. Each item carries the existing fields of `06_RAG_EVALUATION_DATASET.jsonl` (`relevant_chunk_ids`, `expected_references`, `answerability`, `human_review_status`, `dataset_split`).

| Category | Share | Example template (illustrative; the expected references must be labelled by R-JUR, not assumed) | Expected system behaviour |
|---|---|---|---|
| French factual | 25 % | « Quelle est la capitale de la République selon la Constitution de 1987 ? » | Retrieve the article; cite it |
| Haitian Creole | 20 % | « Ki kapital Repiblik Dayiti dapre Konstitisyon an ? » (parallel to French items) | Same relevant chunks as the French twin |
| Explicit article reference | 15 % | « Que dit l'article 1-1 de la Constitution ? » | Exact article at rank 1 (tests D-06) |
| Multi-document | 10 % | Questions needing the Constitution and the Code pénal | All relevant documents in the top K |
| Amended / abrogated | 10 % | Questions on provisions changed by the 2011 amendment | Current wording ranked first; superseded wording flagged |
| Out of corpus | 10 % | Foreign law, or topics with no Haitian source in the corpus | Abstain; no citation |
| Ambiguous | 10 % | Under-specified questions (missing jurisdiction, period or subject) | Ask for clarification or state assumptions |

Splits: `development` 60 %, `validation` 20 %, `test` 20 %, frozen once labelled. French/Creole twins stay in the same split.

### 6.2 Metrics

| Level | Metric | Definition | Initial target (proposal, to be approved) |
|---|---|---|---|
| Retrieval | Recall@K (K=5, 10) | Share of labelled relevant chunks in the top K | ≥ 0.85 @10 (fr), report ht separately |
| Retrieval | Precision@K | Relevant chunks in top K / K | Reported |
| Retrieval | MRR | Mean reciprocal rank of the first relevant chunk | ≥ 0.70 |
| Retrieval | nDCG@10 | Graded ranking quality | Reported |
| Retrieval | Exact-article hit@1 | Explicit-reference category | ≥ 0.95 |
| Retrieval | Duplicate-ID rate | Chunks sharing an ID (D-06) | 0 |
| Answer | Citation validity | Citations resolving to eligible chunks | 100 % |
| Answer | Citation faithfulness | Claims supported by the cited passage (human-audited) | ≥ 0.95 |
| Answer | Answer relevance | Human rating 1–5 | ≥ 4.0 |
| Answer | Hallucination rate | Unsupported claims / total claims | ≤ 2 % |
| Answer | Abstention accuracy | Correct abstentions on out-of-corpus items | ≥ 0.95 |
| Answer | Clarification rate | Ambiguous items handled by a clarification | Reported |

The metric functions in `app/evaluation/retrieval_metrics.py` cover recall, precision, RR and nDCG. Answer-level metrics need a new harness. Synthetic results (such as the AI.3 fixtures, reports 42–43) must remain labelled as synthetic and never be presented as legal retrieval quality.

---

## 7. Correction priorities

| Priority | Items | Why first |
|---|---|---|
| P0 (governance decision, no code) | D-03 | Live public endpoint can show unreviewed text as "verified" |
| P1 (offline, no DB, no AI.3F dependency) | D-05, D-06, D-13, benchmark labelling | Corpus text and chunk identity are the foundation; can proceed in parallel with AI.3F |
| P1 (dependency install) | D-04 | Unblocks two of three documents |
| P2 (after AI.3F D-09) | D-01, D-02, D-07, D-08 | Make private retrieval runnable and consistent with the revalidator |
| P3 | D-09, D-10, R-01, R-02, R-03 | Retrieval quality, measured on the benchmark |
| P4 (after AI.3F acceptance and corpus admission) | Context builder, LLM, D-12, reranker | Generation is only meaningful on an admitted corpus |

---

## 8. Target architecture

```text
OFFLINE CORPUS PIPELINE (versioned artifacts, human gates)
PDF original (immutable, SHA-256)
  → text layer extraction ─┬─→ quality scoring per page
  → OCR (if needed) ───────┘      → human review
  → normalization (normalizer_version, text_normalized_sha256)
  → canonical segmentation (article grammar, uniqueness, coverage report) → human review
  → artifact → DB importer (approved v1 schema, append-only versions)
  → embedding worker (E5 pinned, chunk_checksum-bound, sub-chunks ≤ 512 tokens)

ONLINE (NestJS is the only public API)
React → NestJS /search or /answers (auth, rate limit)
  → FastAPI /internal/v1/retrieve
       dense (E5) + lexical (indexed tsvector, AND→OR) [+ ht→fr query expansion]
       → RRF → optional cross-encoder rerank
  → NestJS revalidation against persisted v1 eligibility (fail closed)
  → context builder (hierarchy context, token budget, dedup)
  → LLM (structured output) → claim-level citation validation → answer or abstention
  → trace: candidates, ranks, rejections, citations (no personal data)
```

---

## 9. Phased correction plan

| Phase | Content | Exit criteria | Authorization |
|---|---|---|---|
| RAG-0 | Decide the D-03 handling; R-JUR labels the benchmark (chunk-level, after RAG-1 IDs are stable) | Decision recorded; ≥ 150 reviewed items | Project owner; R-JUR |
| RAG-1 | Normalization stage; chunker grammar and uniqueness; coverage report; redaction (D-13) | 1987 Constitution: 0 duplicate IDs, coverage of articles 1–298 reported, unit tests on the real extraction | Separate implementation authorization (offline Python only) |
| RAG-2 | OCR toolchain for the penal code and the amendment; per-page confidence; human review | Reviewed text for 214 + 32 pages | Dependency install authorization; reviewers |
| RAG-3 | Contract alignment (D-02), retrieval SQL on the approved schema (D-01), checksum binding (D-08), importer (D-07) | Shared contract tests pass in both services; retrieval returns eligible passages on the isolated DB | AI.3F D-09 |
| RAG-4 | Lexical fixes (D-09), Creole strategy (D-10), hierarchy context and sub-chunks (R-02, R-03); baseline then iteration on the benchmark | Metrics of §6.2 reported for dense / lexical / hybrid, fr and ht | Code authorization |
| RAG-5 | Reranker evaluation; context builder; LLM integration; claim-level citation validation (D-12); abstention | Answer-level targets met on the test split | AI.3F acceptance; corpus admission; LLM data-flow review |

---

## 10. Dependencies with AI.3F

| RAG item | AI.3F dependency |
|---|---|
| D-01, D-02 | D-01, D-02, D-08 (schema and eligibility rules), D-09 (implementation) |
| D-03 | D-08 (what "verified" means); public API change authorization |
| D-07 | D-01 (importer refactor, versions), D-02 |
| D-08 | D-07 (freshness identity: checksum, preprocessing and chunker versions) |
| Corpus admission (any document) | Legal review per source; not granted by any technical step |
| RAG-1, RAG-2, benchmark labelling | **None.** They can start in parallel once separately authorized. |

---

## 11. Conclusion

The RAG pipeline does not currently retrieve legal content end to end.
- **Private path:** blocked by a schema mismatch (D-01) and a contract mismatch (D-02).
- **Live public path:** plain full-text search, gated by legacy flags, which labels results "verified" (D-03).
- **Corpus:** two of three documents need OCR (D-04). The only extractable document has a degraded text layer (D-05), and its chunking produces colliding article IDs (D-06).
- **Measurement:** no labelled evaluation data exists.

The highest-value work that does not wait for AI.3F is: text normalization, chunker fixes, OCR, and benchmark labelling.

No defect in this report has been corrected. Every correction requires a separate, explicit authorization.
