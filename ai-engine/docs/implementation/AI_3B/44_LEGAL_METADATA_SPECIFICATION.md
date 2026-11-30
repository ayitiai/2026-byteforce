# AI.3B — Legal metadata specification

**Contract:** `legal-document-metadata/v1`  
**Status:** implemented as strict Python/Pydantic models and mirrored NestJS TypeScript types; persistence is not implemented.

## Design rule

Metadata is document-version-specific. Missing or uncertain facts remain `null`, `pending`, or `unknown`; the system does not infer legal validity from an official-looking URL, successful download, text extraction, or embedding. `rag_eligible` is false unless every gate is explicitly approved with a reviewer, timestamp, and evidence bound to the exact PDF SHA-256.

## Fields

| Group | Required fields and meaning |
|---|---|
| `schema_version` | Literal `legal-document-metadata/v1`; unknown fields are rejected. |
| `provenance` | Stable `source_identifier`; official URL, issuing institution, original filename, acquisition date, exact lowercase SHA-256, `document_version`; `verification_status` (`pending`, `verified`, `rejected`), evidence references and reviewer/timestamp/rejection reason. Verified provenance requires evidence bound to the exact hash. |
| `applicability` | Jurisdiction `HT`; document type (`constitution`, `code`, `law`, `decree`, `regulation`, `treaty`); publication/effective/repeal dates; legal status (`pending_legal_review`, `in_force`, `not_yet_effective`, `repealed`, `superseded`, `unknown`, `rejected`); legal review; amendment and supersession relationships with separate legal-effect reviews; consolidation status (`separate_act`, `in_progress`, `reviewed_consolidation`, `rejected`). |
| `extraction` | Extraction status, OCR status and OCR review, extraction review, language, optional language detail, page count, segmentation status, chunk review. OCR is not required only when explicitly marked `not_required`. |
| `eligibility` | Boolean `rag_eligible`, matching decision (`pending`, `eligible`, `rejected`), reviewer, timestamp, evidence, rejection reason. Eligible requires every parent gate and hash-bound evidence. |

Evidence has `kind`, non-empty `reference`, and `subject_sha256` (or explicit null for non-file evidence). Review decisions are `pending`, `approved`, or `rejected`; completed decisions require reviewer, timestamp, and evidence. Rejections require a reason. Models reject extra fields and invalid combinations. See `ai-engine/app/legal_metadata/models.py`; the NestJS mirror is `backend/src/modules/legal-source/contracts/legal-document-metadata-v1.ts`.

## Compatibility and limitations

This is a proposed v1 metadata contract, not a claim that current TypeORM tables persist it. The existing schema stores a subset (title/type/domain/language/version/URL/in-force dates and basic verification fields). Do not map unknown or unreviewed values to existing `inForce=true`. The importer now defaults omitted `inForce` to false and rejects non-boolean values; that legacy field alone is insufficient to grant RAG eligibility.
