# RAG-1 — Text normalization and legal article chunking

**Date:** 2026-11-30
**Branch:** `feat/rag1-normalization-chunking`
**Authorization:** project owner, RAG-1 (offline Python pipeline only)
**Addresses:** RAG diagnostic report defects D-05 (no normalization) and D-06 (article number collisions)
**Governance:** `AI_3F_BLOCKED_APPROVAL` unchanged.

No database, migration, schema, dependency, corpus artifact or governance document was modified. Public RAG search was not activated.

## 1. Changes

| File | Change |
|---|---|
| `app/document_processing/normalization.py` (new) | `legal-text-normalize-v1`. Line-preserving: NFC, space-like characters (NBSP, NNBSP, tab, …), invisible characters (soft hyphen, zero-width, BOM) and space runs; trims lines. Never changes letters or digits, never joins lines. |
| `app/chunking/legal_chunker.py` | `legal-article-regex-v2`: new header grammar, flagged number repairs, `find_article_markers`, `analyze_article_markers`, fail-closed checks, new chunk fields. |
| `tests/test_normalization.py` (new) | 7 tests |
| `tests/test_legal_chunker_v2.py` (new) | 16 tests (grammar, repairs, cross-references, fail-closed behaviour, page bounds, chunk fields) |
| `tests/test_constitution_segmentation.py` (new) | 4 tests on the real 1987 Constitution extraction (read-only), including the v1 baseline |
| `docs/CHUNKING_IMPLEMENTATION.md` | v2 section |

**Chunk contract.** All existing fields are kept. `text_original` is still the extracted text, now including the article header line, and `text_sha256` is still its hash. New fields:
- `text_normalized` and `text_normalized_sha256`
- `normalizer_version`
- `article_header_raw`
- `article_number_repaired`

`chunker_version` becomes `legal-article-regex-v2`.

## 2. Before / after on the real Constitution extraction

Source: `data/document-artifacts/constitution-haiti-1987/run-20261125/extracted-pages.jsonl` (50 pages, pypdf layout text layer).

| Measure | v1 | v2 |
|---|---|---|
| Article markers detected | 428 | 439 |
| Distinct article identifiers | 262 | **438** |
| Identifiers shared by several articles | 80 | **1** |
| Main numbers 1–298 never detected | 36 | 29 |
| Headers repaired (flagged) | — (silent) | 33 |
| Header-like lines left for review | — (silently merged) | 17 |
| Normalized text size | 180,741 chars | 118,251 chars (space runs removed) |

These values are asserted by `tests/test_constitution_segmentation.py`.

Examples of repaired headers (raw → identifier):
- `Article p mier-1` → `1-1`
- `Article ] 26` → `126`
- `Article J3l` → `131`
- `Article l 30` → `130`
- `Art-icle 1 52` → `152`
- `Article 26 7-3` → `267-3`
- `Article 42-l` → `42-1`

Under v1, `12-1` and `12` collided, and "Article premier" was not detected.

## 3. Limits of the extraction (not fixable by RAG-1)

1. **The 1987 Constitution "native" text layer is itself a low-quality embedded OCR layer.** It contains split letters ("e s t", "t a Ville") and misrecognised words ("Baiti", "ind,pendante"). The normalizer deliberately leaves them: correcting words would alter legal text without review.
2. **One remaining collision:** `Article 1:5` (article 15, with a misread colon) parses as a second article 1.
3. **17 headers cannot be parsed safely**, for example `Article ~7-1`, `Article 8"5`, `Article 2Y2`, `Article 35-3"`, `Article 68 Le Mandat` (no separator). The digit is unknowable from the text, so no repair is attempted.
4. **29 main article numbers** in 1–298 are not detected. They are either among the unparsed headers above, or their header is not at a line start or not present in the text layer.

Because of 2 and 3, **`chunk_reviewed_act` deliberately refuses to chunk this document** until a human resolves those lines, rather than producing wrong article identities. Resolution requires either an OCR re-run (RAG-2, separate authorization) or reviewed manual corrections recorded as a separate artifact.

Other limits:
- **No de-hyphenation.** Line-end hyphens (15 occurrences) are kept, because joining cannot distinguish "consti-tution" from "Port-au-Prince".
- **Penal code and 2011 amendment:** they have no text layer (D-04) and are not addressed here.

## 4. Residual risks

| Risk | Note |
|---|---|
| The embedding input is still `text_original` (`app/embedding/batch.py`) | Embedding the normalized text changes the embedding identity (`preprocessing_version`). This is tied to the AI.3F D-07 freshness decision, so it was intentionally not changed. |
| The TypeScript importer (`content-splitter.ts`) has its own grammar | The two chunkers still diverge (D-07). Not in RAG-1 scope. |
| Heuristic header detection may flag a legitimate cross-reference that starts a line with a capitalised word | This fails closed (review), so it does not corrupt chunks. |
| The one-like repair (`l I J ] | !` → `1`) could be wrong in an unseen document | Every repair is flagged with its raw header for review. |

## 5. Tests

`ai-engine/.venv/Scripts/python.exe -m unittest discover -s tests -t .` → **77 tests, OK, 4 skipped**. The baseline before the change was 50 tests, OK, 4 skipped; the same tests are skipped, because they need a model cache or a database. Standard-library `unittest` only; no dependency was installed.

## 6. Recommendation

Validate the branch for merge: the identity defect is fixed and failure modes are explicit. Next steps:
- human review of the 17 unparsed headers and of the `1:5` line;
- RAG-2 (OCR), for this document too, to compare against the embedded text layer;
- decide (with AI.3F D-07) whether embeddings use `text_normalized`.
