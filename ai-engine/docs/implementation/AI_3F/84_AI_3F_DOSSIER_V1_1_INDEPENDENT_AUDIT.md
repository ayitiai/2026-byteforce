# AI.3F — Independent audit of dossier 81 v1.1

**Audited document:** `81_AI_3F_FORMAL_APPROVAL_DOSSIER.md` (JP-AI3F-GOV-001, version 1.1, French)
**Context documents:** `82_AI_3F_DOSSIER_CONSISTENCY_AUDIT.md` (audit of v1.0), `83_AI_3F_DOSSIER_REVISION_REPORT.md` (author's revision report)
**Phase status: `AI_3F_BLOCKED_APPROVAL` — unchanged**
**Date:** 2026-11-30

## 1. Verdict

**`READY_WITH_RESERVATIONS`**

This verdict covers one question only: is dossier 81 v1.1 ready to go to human reviewers **as a proposal**? It does not mean the schema, the vocabulary, the permissions, the recovery objective or any source is approved. It does not authorize implementation, migrations, database connections or tests. The phase status stays `AI_3F_BLOCKED_APPROVAL`.

Summary of results:

- **Schema and code claims:** I checked every one of them against source files. None is wrong in a way that would mislead a reviewer about what exists. Entity, table, column, constraint, FK and `ON DELETE` statements are correct. Symbol names and the behaviour described in §5.2.1 are correct. The module-wiring claims are correct. The issues found are a few line ranges that are slightly off and one constraint name written in the wrong case.
- **Corrections P1–P3 from audit 82:** all are resolved at the documentary level. The decisions behind them remain open.
- **Governance integrity:** intact. No approval, eligibility, passed gate or executed test is claimed. The approval forms are blank and the §12 checkboxes are unticked.
- **Reservations:** none is HIGH severity. Three MEDIUM findings should be fixed before signatures are collected:
  - F-01: §3 still carries proposal reference **1.0**.
  - F-02: the change trail from v1.0 to v1.1 cannot be verified and conflicts with audit 82.
  - F-03: several "declared status" entries in the §14 register paraphrase the documents instead of quoting their status lines.

## 2. Scope and method

The audit was read-only. I compared each claim in 81 with the source files and did not rely on the claims in 81 or 83. The only file created is this report.

**Files read**

- **Dossier and audits:** `AI_3F/81_…`, `82_…`, `83_…`. Status lines or headers of `AI_3F/73`–`80`.
- **Entities:** `backend/src/modules/legal-source/entities/legal-source.entity.ts`, `legal-source-chunk.entity.ts`, `legal-chunk-embedding.entity.ts`, and `legal-source-entities.spec.ts` (cascade assertion).
- **Migrations:** `backend/src/migrations/1794871317453-KnowledgeBaseModel.ts`, `1794873886182-LegalSourceFullTextSearch.ts`, `1794875000000-LegalSourceVerificationMetadata.ts`, `1794878000000-EnforceBackendOnlyDataAccess.ts`, `1794879000000-LegalChunkEmbeddings.ts`, and the `REVOKE` lines of `1794859226830-SecurePublicSchemaRLS.ts`. I also searched all of `backend/src/migrations` for `legal_source` and `legal_chunk_embeddings`. Only these five migrations reference the legal tables: 1794871317453, 1794873886182, 1794875000000, 1794878000000 and 1794879000000.
- **Contract and services:**
  - `backend/src/modules/legal-source/contracts/legal-document-metadata-v1.ts`
  - `retrieval-eligibility.service.ts`
  - `import/legal-source-import.service.ts` (l. 1–120)
  - `repository/legal-chunk-embedding.repository.ts`
  - `legal-source.module.ts`
  - `backend/src/modules/public-api/public-api.module.ts`
  - `public-api/ai-engine/retrieval-integration.service.ts`
- **Python contract:** `ai-engine/app/legal_metadata/models.py` (all of it). I confirmed that `lifecycle.py` exists.
- **Whole-tree search:** all of `backend/src` for `RetrievalEligibilityService`, `RetrievalIntegrationService`, `RetrievalEligibilityLookup`, `findByChunkIds`, `retrieval-eligibility` and `retrieval-integration`.
- **AI.2B reports:** `34_BACKUP_EXPORT_REPORT.md`, `34_BACKUP_RECOVERY_ASSESSMENT.md`, `35_BACKUP_RESTORATION_REHEARSAL.md`, `36_BACKUP_DEPENDENCY_ANALYSIS.md`, plus the role and privilege passages of `11`, `18` and `25`.
- **Earlier phase reports:**
  - AI.3B 44–50: status lines, and 44 l. 15–17.
  - AI.3C 51–57: status lines.
  - AI.3D 61, 63, 64: headers and status lines.
  - AI.3E 65–72: headers and status lines. For 69, the full "Existing controls" and role sections.

**Not done.** I executed nothing: no tests, builds, migrations, database or Supabase connections, containers, package installs or network calls. I opened no `.env` file and printed no secrets. I modified no existing file. I created no approval and simulated none. The project is not a Git repository and no copy of dossier v1.0 exists in the workspace (filename search). Claims about what v1.0 contained therefore cannot be verified (see F-02).

## 3. Verification matrix

**Status key**

- **Confirmed:** the claim matches the source.
- **Minor discrepancy:** a small line-range slip, case difference or wording issue.
- **Incorrect:** a wrong symbol, wrong behaviour or false statement.
- **Unverifiable:** the claim cannot be checked with the evidence available.

Paths are relative to the repository root unless stated otherwise.

### 3.1 Schema facts (81 §3.2 and "Faits de schéma vérifiés")

| # | Claim in 81 | Evidence | Status |
|---|---|---|---|
| S1 | `LegalSource` → `public.legal_source`, implemented in the entity and in KnowledgeBaseModel (l. 110). | `legal-source.entity.ts` l. 15–19; `1794871317453` l. 20 | Confirmed |
| S2 | `legal_source` columns are `id, title, sourceType, domain, jurisdiction, language, version (varchar 50, nullable), officialUrl, inForce (default true), publishedAt, effectiveFrom, repealedAt, verifiedAt, verifiedBy, verificationStatus (default 'pending'), createdAt, updateAt` (l. 122). | `1794871317453` l. 20; `1794875000000` l. 83–89; entity l. 20–131 | Confirmed |
| S3 | `legal_source` has no `sourceIdentifier`, `sourceSha256`, `schema_version`, extraction/OCR/segmentation status, `legal_status`, `consolidation_status` or `ragEligible` (l. 122). | Same files; only five migrations touch the legal tables. | Confirmed |
| S4 | `legal_source_chunk` columns are `id, "source-id", reference, content, chunkIndex, language, createdAt`, plus a generated `searchVector` column that the entity does not map (l. 123). | `1794871317453` l. 24; `1794873886182` l. 62; `legal-source-chunk.entity.ts` l. 151–197 (no `searchVector`) | Confirmed |
| S5 | `UQ_legal_source_chunk_source_reference (source-id, reference)`; `FK_legal_source_chunk_source_id … ON DELETE CASCADE` (l. 111, 123). | `1794871317453` l. 24, 26; entity l. 149, 161–164 | Confirmed |
| S6 | The cascade is pinned by the test "links each chunk to its source with a cascade FK", which expects `onDelete === 'CASCADE'` (l. 124). | `legal-source-entities.spec.ts` l. 93, 100 | Confirmed |
| S7 | `legal_chunk_embeddings.chunk_id` has an FK with `ON DELETE RESTRICT` (l. 112, 125, 144). | `1794879000000` l. 136–137; `legal-chunk-embedding.entity.ts` l. 246 | Confirmed |
| S8 | Unique constraint `UQ_legal_chunk_embeddings_config (chunk_id, embedding_model, model_revision, preprocessing_version, chunker_version, chunk_checksum)` (l. 125). | `1794879000000` l. 138–139: the name is **unquoted**, so PostgreSQL stores it as `uq_legal_chunk_embeddings_config`. Entity l. 213 and repository l. 77 use the lowercase name. | Minor discrepancy (F-05) |
| S9 | CHECK constraints: dimension = 384, normalisation = 'l2', 64-character hex checksum (l. 125). | `1794879000000` l. 140–142 | Confirmed |
| S10 | `legal_chunk_embeddings` has no `source_sha256` or `document_version` column (l. 125). | `1794879000000` l. 122–134 | Confirmed |
| S11 | The importer finds a source by `title + sourceType + jurisdiction + version`, updates it in place, then deletes and recreates its chunks; cited at "l. 63–84" (l. 126). | `legal-source-import.service.ts` l. 63–72 (lookup), 75–83 (in-place update), 84 (delete), **103–113 (recreation, outside the cited range)** | Minor discrepancy (F-04): behaviour confirmed, range incomplete |
| S12 | `getByChunk` filters on chunk, model, revision, preprocessing and chunker but not `chunk_checksum`; `LIMIT 1` is non-deterministic (l. 127). | `legal-chunk-embedding.repository.ts` l. 45–48 (no checksum, no `ORDER BY`); the unique constraint includes the checksum (migration l. 139) | Confirmed |
| S13 | `LegalSourceReviewDecision`, `LegalSourceReviewEvidence` and `LegalSourceVersionRelationship` are proposed and absent (l. 113–115). | No entity files or migrations exist for them (entities directory listing; migration search) | Confirmed |
| S14 | `LegalSourceVersion`, `LegalChunk`, `LegalChunkReviewDecision` and `LegalEmbedding` are not implemented (l. 116). | Entities directory holds only the three entity files and one spec | Confirmed |
| S15 | Proposed relationship edges use two FKs to `legal_source.id` (l. 143). | The contract stores relationships as a string: `DocumentRelationshipV1.related_source_identifier` (TS l. 118, Py l. 137). 81 does not mention this mapping gap; 83 §5 item 2 does. | Confirmed as a proposal; omission (F-08) |

### 3.2 Code references (81 §5.2 and §5.2.1)

| # | Claim in 81 | Evidence | Status |
|---|---|---|---|
| C1 | `isRagEligibleMetadataV1` is at contract l. 88–105. The listed gates are hash and filename/version; verified provenance with reviewer, date and hash-bound evidence; `in_force` plus approved applicability review; consolidation not `in_progress`/`rejected`; approved, hash-bound relationship reviews; extraction and segmentation `completed`; OCR rule and OCR review; extraction and chunk reviews approved; `page_count ≥ 1`; eligible decision with reviewer, date and hash-bound evidence. | Function spans l. 88–**106**. Every gate is at l. 91–105. | Minor discrepancy (range off by 1); behaviour confirmed |
| C2 | `isApproved` and `hashBound` are at l. 107–114. | `hashBound` l. 108–110; `isApproved` l. 112–114 | Confirmed |
| C3 | `isChunkEligibleMetadataV1` is at l. 193–208; parent eligible, same identifier/hash/version, approved hash-bound chunk review. | l. 193–208 | Confirmed |
| C4 | `isEmbeddingCurrentMetadataV1` is at l. 210–226; chunk eligible, matching chunk_id/hash/version, `chunk_sha256 = text_sha256`, non-empty model and revision. | l. 210–226 | Confirmed |
| C5 | `RetrievalEligibilityService.revalidate` is at l. 41–75; any error raises `BadGatewayException` with code `ai_engine_untrusted_retrieval` for the whole response; the exception builder is at l. 155–160. | l. 41–75; `rejectedCandidates` l. 155–160 | Confirmed |
| C6 | `isUsablePassage` is at l. 78–133. It checks HT jurisdiction, ISO dates and date bounds against `asOf`, `in_force`, reviews approved on or before `asOf`, title/type/language/article/page, content SHA-256 = `text_sha256`, and model/revision. | l. 78–133 (checks at l. 96–129) | Confirmed |
| C7 | `RetrievalEligibilityLookup` is at l. 30–32. | l. 30–32 | Confirmed |
| C8 | Python `LegalDocumentMetadataV1` has validators at "l. 256–302". | The class starts at l. 256. Validator `eligible_document_has_all_approved_gates` is at l. 265–301. Line 302 is blank. | Minor discrepancy (F-04) |
| C9 | Python `chunk_is_eligible` is at l. 338 and `embedding_is_current` at l. 349. | `models.py` l. 338, 349 | Confirmed |
| C10 | The Python code is described as a "mirror" of the TypeScript checks (l. 286). | `chunk_is_eligible` checks only `parent.eligibility.rag_eligible` (l. 340) and relies on the model validator. `embedding_is_current` (l. 349–355) does not re-check chunk eligibility. The TS functions recompute both (TS l. 198, 215). The behaviour is equivalent only for objects that passed Pydantic validation. | Minor discrepancy (F-07) |
| C11 | `EmbeddingProvenanceV1` has no `preprocessing_version`/`chunker_version`; the revalidator compares only model and revision (l. 290). | TS l. 184–191; Py l. 327–335; service l. 128–129 | Confirmed |
| C12 | §5.2 matrix, V1-MODEL: the repository search compares the configuration (l. 269). | Repository `search` l. 111–113 | Confirmed |
| C13 | §5.2 matrix, V1-CHUNK: the current chunk table has only `source-id, reference, content, chunkIndex, language` (l. 267). | `1794871317453` l. 24. Also has `id`, `createdAt` and the generated `searchVector`. | Confirmed (simplified wording) |
| C14 | §5.2 matrix, V1-REV: no revision allocator, lock or revision field exists in the entities, migrations or contract (l. 264). | No such field in the three entities, five migrations or contract | Confirmed |

### 3.3 Module wiring (81 §5.2.1, "Limites vérifiées", l. 291)

| # | Claim in 81 | Evidence | Status |
|---|---|---|---|
| W1 | `RetrievalEligibilityLookup` has no implementation. | The only `findByChunkIds` occurrences in `backend/src` are the interface (service l. 31), the call (l. 55) and inline test doubles in `retrieval-eligibility.service.spec.ts` l. 160, 168, 173, 187. No class implements the interface. | Confirmed |
| W2 | `RetrievalEligibilityService` is not registered in any NestJS module. | It appears only in its own file, its spec, and `retrieval-integration.service(.spec).ts`. It has no `@Injectable` decorator (service l. 38). `legal-source.module.ts` registers other providers (l. 18–22) but not this one. | Confirmed |
| W3 | `RetrievalIntegrationService` is not declared in `PublicApiModule`. | `public-api.module.ts` l. 16–34 lists only `PublicApiService` and `AI_ENGINE_CLIENT`. The class has no decorator (`retrieval-integration.service.ts` l. 6). | Confirmed |
| W4 | Revalidation is exercised only by unit tests, which were not re-run in this revision. | Consistent with W1–W3. AI.3D 63 l. 22 reports earlier passing runs. Re-running them is out of scope here. | Confirmed (no-rerun claim not verifiable, but consistent) |

### 3.4 Enum tables (81 §4.3)

| # | Claim in 81 | Evidence (TS / Python) | Status |
|---|---|---|---|
| E1 | `REVIEW_STATUSES` = `pending, approved, rejected`. | TS l. 8 / Py l. 28–31 | Confirmed |
| E2 | `EligibilityDecisionV1.decision` = `pending, eligible, rejected`; `rag_eligible` true if and only if `eligible`. | TS l. 38 (inline literal, outside the cited "l. 4–17") / Py l. 235. The "if and only if" rule is enforced only in Python (l. 243). The TS code only requires both to be true in `isRagEligibleMetadataV1` (l. 104). | Minor discrepancy (F-04, F-06) |
| E3 | `SOURCE_VERIFICATION_STATUSES` = `pending, verified, rejected`. | TS l. 4 / Py l. 12–15 | Confirmed |
| E4 | `LEGAL_STATUSES` (7 values, including `superseded`). | TS l. 5–7 / Py l. 18–25 | Confirmed |
| E5 | `consolidation_status` = `separate_act, in_progress, reviewed_consolidation, rejected`. | TS l. 12 / Py l. 55–59 | Confirmed |
| E6 | `DocumentRelationshipV1.relationship` (6 values). | TS l. 15–17 / Py l. 62–68 | Confirmed |
| E7 | `ReviewDecisionV1.status` is used for applicability, extraction, OCR, chunk and relationship legal-effect reviews. | TS l. 68, 76, 77, 82, 119 | Confirmed |
| E8 | `on_hold`, `revocation` and decision `supersession` are absent from the contract. | Not present in TS l. 4–17 or in the Py enums | Confirmed |
| E9 | The table is presented as the v1 contract's enums. | It omits `EXTRACTION_STATUSES` (TS l. 9), `OCR_STATUSES` (l. 10), `SEGMENTATION_STATUSES` (l. 11) and `extraction_method` (l. 179). The V1-EXT and V1-CHUNK gates depend on these. | Minor discrepancy (F-06) |

### 3.5 RLS, grants and backup (81 §7.1 and §9.1)

| # | Claim in 81 | Evidence | Status |
|---|---|---|---|
| R1 | Migrations 1794871317453, 1794878000000 and 1794879000000 enable RLS and revoke rights from `PUBLIC`, `anon` and `authenticated` on the legal tables, with no policy (l. 342). | `1794871317453` l. 27–30 (revokes **anon, authenticated** only). `1794878000000` l. 19–20, 25–27 (adds `PUBLIC` for `legal_source` and `legal_source_chunk`). `1794879000000` l. 150–153 (`PUBLIC, anon, authenticated` on embeddings). None of them contains `CREATE POLICY`. | Confirmed (true for the migrations together, not for each one) |
| R2 | The TypeORM `postgres` identity has `BYPASSRLS`, according to AI.3E 69; no least-privilege roles have been created or verified (l. 342). | AI.3E 69 l. 7, 34; AI.2B 25 l. 5; AI.2B 11 l. 5; migration comment `1794871317453` l. 12 | Confirmed |
| R3 | The permission matrix is normative and proposed, not observed (l. 342). | Consistent with AI.3E 69 l. 34 and AI.3F 78 l. 3 | Confirmed |
| B1 | The archive passed its SHA-256 checks; the restore failed on `supabase_vault`; the transaction was rolled back; a full restore was not demonstrated (l. 463–466). | AI.2B 35 l. 9, 11, 91; AI.2B 34 l. 11 | Confirmed |
| B2 | The archive and the rehearsal target must be preserved (l. 467). | AI.2B 35 l. 11, 69 ("retained", "preserved") | Confirmed |
| B3 | The failure is a target capability gap (`supabase_vault` 0.3.2 absent from the generic PostgreSQL 17.12 image), not archive corruption (l. 468). | AI.2B 36 l. 9, 11 | Confirmed |
| B4 | The header declares 607 TOC entries and the listing has 600; this is unresolved (l. 469). | AI.2B 36 l. 15; AI.2B 34 l. 11 (600 read) | Confirmed |
| B5 | No Vault row was inspected; the logical archive does not restore the control plane or the Vault keys (l. 470). | AI.2B 36 l. 17, 38, 44 | Confirmed |
| B6 | "Report 36 finds" that at export time the source database had no JuriPredict business tables, only an empty `public.migrations` (l. 471). | AI.2B 36 l. 11, 20 attributes this to report **33** (preflight). The export-time statement is in AI.2B **34** l. 29. | Minor discrepancy (F-10): fact confirmed, attribution imprecise |

### 3.6 Evidence register (81 §14)

All 17 listed paths exist under `ai-engine/docs/implementation/`. The `lifecycle.py` file cited in l. 639 also exists.

| Register entry | Declared in 81 | Document's own status line | Status |
|---|---|---|---|
| AI.2B-34 | `EXPORT_COMPLETED` | 34_BACKUP_EXPORT_REPORT l. 3 "Final status: EXPORT_COMPLETED"; header AI.2B.7A | Confirmed |
| AI.2B-34bis | `REVIEW_REQUIRED` | 34_BACKUP_RECOVERY_ASSESSMENT l. 3 "Status: REVIEW_REQUIRED"; header AI.2B.7 | Confirmed |
| AI.2B-35 | "Restauration échouée sur `supabase_vault`" | l. 3 "**Final status: BLOCKED**" | Minor discrepancy (F-03): paraphrase, not the status |
| AI.2B-36 | "Analyse; incertitude TOC 607/600" | l. 3 "**Final status: DEPENDENCY_UNDERSTOOD**" | Minor discrepancy (F-03) |
| AI.3B-44 to 50 | PARTIAL | 50 l. 3 "Status: PARTIAL" | Confirmed |
| AI.3C-51 to 57 | `AI_3C_PARTIAL` | 57 l. 3 | Confirmed |
| AI.3D-61 | "Spécification" | No status line; title "Eligibility revalidation specification" | Confirmed (descriptive) |
| AI.3D-63 | "Tests locaux rapportés" | No status line; l. 22 reports 6 suites and 40 tests passed | Confirmed (descriptive) |
| AI.3D-64 | `AI_3D_PARTIAL` | 64 l. 3 | Confirmed |
| AI.3E-65 to 70 | "Recommandations" | 65 l. 3 "Read-only source inventory"; 66 l. 3 "Recommendation…design only"; 67, 68, 70 have no status line; 69 says "source review" | Minor discrepancy (F-03): 65 is an inventory, not recommendations |
| AI.3E-71 | "En attente" | 71 l. 3 "Approval status: pending" | Confirmed |
| AI.3E-72 | `AI_3E_PARTIAL` | 72 l. 3 | Confirmed |
| AI.3F-73 to 79 | "Plans; aucun test AI.3F exécuté" | 73 l. 3 "Decision: `AI_3F_BLOCKED_APPROVAL`" (a gate decision, not a plan); 74 l. 3 "not implemented"; 75 l. 3 "design and test plan only"; 76 l. 3 "planned only"; 78 l. 3 "not run"; 79 l. 5 "No AI.3F tests were executed" | Minor discrepancy (F-03) for 73; the rest are confirmed |
| AI.3F-80 | `AI_3F_BLOCKED_APPROVAL` | 80 l. 3, 28 | Confirmed |
| AI.3F-82 | `READY_WITH_RESERVATIONS` (on v1.0) | 82 l. 3 | Confirmed |
| AI.3F-83 | Report of this revision | 83 header | Confirmed |

### 3.7 Internal consistency of v1.1

| # | Observation | Evidence | Status |
|---|---|---|---|
| I1 | The proposal reference in §3 says **1.0**; the header and §16 say 1.1. | 81 l. 86 vs l. 7 and l. 665 | Incorrect (F-01) |
| I2 | §3.2 states CASCADE as the current behaviour, while the §3.2 relationship table proposes RESTRICT "à terme". | l. 111, 123–124 vs l. 139 | Consistent |
| I3 | §2.1 phase statuses vs register statuses. | l. 39–49 vs l. 622–635 | Consistent |
| I4 | Section cross-references in §16 (3.2, 4.3, 5.2.1, 7.1, 9.1, 14). | All six sections exist with the stated content | Consistent |

## 4. Status of audit 82 corrections P1–P3

| 82 item (§9) | Status in 81 v1.1 | Evidence in 81 | Remarks |
|---|---|---|---|
| P1: present `legal_source_version` as an alternative to decide, not a base entity; decide on `legal_source_version_relationship` | **Resolved (documentary)** | l. 116, 129–133 (rejected as base, reopening needs explicit decision); l. 115, 143 (relationship entity proposed) | The decision itself is still open (D-01/D-02). The relationship FK design does not address the contract's string `related_source_identifier` (F-08). When and how this text was introduced cannot be verified (F-02). |
| P1: replace or label `legal_chunk`/`legal_embedding`; document the source→chunk cascade and the change strategy | **Resolved** | l. 108–116 (real TypeORM names, aliases abandoned); l. 111, 123–124 (CASCADE and the test that pins it); l. 139 (move to RESTRICT after the importer is refactored) | The interaction between the importer's delete and the embedding RESTRICT FK is not mentioned (F-09). |
| P1: complete or reference the eligibility matrix (consolidation, relationships, hash-bound evidence, checksum freshness, exact embedding configuration) | **Resolved** | l. 258–270 (matrix); l. 274–291 (§5.2.1 exact symbols and limits); l. 127, 268, 290 (checksum gap and configuration not in freshness) | Line ranges are slightly off (F-04). |
| P2: separate states from `revoked`/`superseded` events; define transitions | **Resolved (documentary)** | l. 202–223 (A: contract enums; B: proposed state and events; C: transitions not approved; term collision flagged) | The enum table is incomplete (F-06). The transitions remain a D-04 decision. |
| P2: precise AI.3E 65–72 and AI.3D 63–64 references; add AI.3B and AI.3C | **Resolved** | l. 618–637 | Several status cells paraphrase the documents instead of quoting them (F-03). |
| P2: link AI.2B.7C / report 36; TOC uncertainty; Vault data and key limits | **Resolved** | l. 468–471 | Attribution of one fact is imprecise (F-10). |
| P3: state that the permission matrix and validation plan are proposed, and that grants, RLS and tests are unverified or not run | **Resolved** | l. 342 (matrix "normative et proposée, non observée"; no grant tested); l. 379 (no §8 test authorized) | — |

All P1–P3 corrections are resolved at the documentary level. Every human decision behind them (D-01 to D-10) remains open, which is correct.

## 5. Accuracy of report 83

| 83 claim | Assessment |
|---|---|
| §1: "Every entity name, table name, constraint and code reference added to 81 was checked against the source files." | **Mostly accurate, slightly overclaimed.** The substance is correct. The following are imprecise: the case of the constraint name (F-05), the importer range (F-04), the contract range for enums ("l. 4–17" does not cover `EligibilityDecisionV1.decision` at l. 38), and the Python validator range. |
| §1 and §3: two new code-level findings (cascade pinned by a test; services and lookup not wired) are recorded in 81. | **Accurate.** 81 l. 124 and l. 291 record them; W1–W3 and S6 confirm them. |
| §2: list of documents inspected. | Plausible. 83 does not list AI.2B 35, yet 81 §14 gives a status for 35 (paraphrased, F-03). |
| §3: list of changes; "Unchanged on purpose: §§1–2, 3.1, 3.3, …" and implicitly the rest of §3.2. | **Cannot be verified, and possibly incomplete.** 82 described v1.0 §3.2 as listing `legal_source_version`, `legal_chunk` and `legal_embedding` as entities (82 l. 44, 46–47, 94–95), and §5.2 as a "synthetic list" (82 l. 58). Version 1.1 has a fully rewritten §3.2 entity table, a "Choix de version documentaire" subsection, a relationship table and a full §5.2 matrix. 83 §3 and 81 §16 (l. 665) record none of these as changed. See F-02. |
| §4, P1 row: "Already handled in the v1.0 text in the repository … Verified as still accurate." | **Contradicts audit 82** (82 l. 44, 94), and no v1.0 copy or VCS history exists to settle it. Either 82 audited a text different from the v1.0 that was in the repository, or 83 understates the revision. In both cases the trail is not auditable (F-02). |
| §4, evidence citations (`1794871317453` l. 26; contract l. 88–114, 193–226; 36 l. 9–20; AI.3E 69 l. 7). | Accurate, apart from the slight range issues already noted (l. 88–105/106). |
| §3, row 14: register replaced "with … the declared status of each document". | **Overclaim.** Several entries are paraphrases rather than the declared status (F-03). |
| §5: remaining decisions (version model, relationship persistence by string identifier, vocabulary, freshness, reviewer authority, grants, recovery, wiring, no VCS). | **Accurate** and appropriately framed as decisions. Item 2 (string `related_source_identifier`) is correct (TS l. 118), but 81 does not carry it (F-08). |
| §8: "ready for initial human review as a proposal"; not approved; §12 conditions unmet; status blocked; recommends an independent re-audit and discloses same-agent authorship. | **Accurate and properly hedged.** |

## 6. Governance integrity findings

- **Status:**
  - Header l. 8: `PENDING_HUMAN_APPROVAL` with phase `AI_3F_BLOCKED_APPROVAL` unchanged.
  - §15 l. 654–656: `AI_3F_BLOCKED_APPROVAL`.
  - §12 l. 587–595: all checkboxes unticked.
- **Approval forms** (§11.1–11.4, l. 516–575): every field is blank. The decision line in §11.1 (l. 522) lists the options "APPROVED / REJECTED / NEEDS_REVISION" and selects none.
- **Decisions D-01 to D-10** (l. 497–508): all "En attente".
- **No claim of eligibility, passed gate or executed test.** §5.2 l. 256 and l. 272 explicitly deny legal approval, persistence, effective rights and eligibility. §5.2.1 l. 291 states the unit tests were not re-run. §8 l. 379 and §8.6 l. 455 deny authorization and approval. §13 l. 612 says no source is declared eligible.
- **Wording that could be misread (all LOW):**
  - §1 l. 30, objective 6: "Autoriser, le cas échéant, une implémentation et des tests exclusivement locaux". Read on its own, this could suggest the dossier itself authorizes. The rule at l. 33 and §11.4 counter that reading. Suggested wording: "Recueillir, le cas échéant, l'autorisation distincte d'une implémentation…" (F-11).
  - Headings "Faits de schéma vérifiés" (l. 118) and "Limites vérifiées" (l. 288). "Vérifié" means verified by reading files; l. 120 says so explicitly, so these headings are acceptable. They do not imply database verification.
  - §2.1 "Terminée" for AI.1/AI.2 is marked as "État rapporté" and l. 51 disclaims independent verification. Acceptable.
- **Conclusion:** no wording in v1.1 claims or implies approval, eligibility, a passed gate, an executed test or implementation authorization. Governance integrity is preserved.

## 7. Findings

| ID | Severity | Finding | Evidence | Recommended correction |
|---|---|---|---|---|
| F-01 | MEDIUM | §3 still carries `AI.3F-SCHEMA-PROPOSAL-1.0` while the header and §16 bind approvals to v1.1. An approver citing "the §3 proposal" would cite a superseded identifier. | 81 l. 86 vs l. 7, l. 665 | Change l. 86 to `AI.3F-SCHEMA-PROPOSAL-1.1`, or state that §3 is part of proposal 1.1. |
| F-02 | MEDIUM | The v1.0→v1.1 change trail cannot be verified and conflicts with audit 82. 83 says `legal_source_version` was already handled in v1.0, while 82 describes v1.0 differently. The rewritten §3.2 table, "Choix de version", the relationship table and the full §5.2 matrix are not listed as changes in 83 §3 or 81 §16. There is no VCS and no v1.0 copy. | 82 l. 44, 46–47, 58, 94–95; 83 l. 47, 53; 81 l. 108–145, 258–270, 665 | Amend 81 §16 and 83 §3 to list every section that differs from what 82 audited, or state explicitly that the v1.0 baseline cannot be reconstructed. Record a SHA-256 of 81 v1.1 in the approval forms, as 83 §9 recommends. |
| F-03 | MEDIUM | The §14 "Statut déclaré du document" column paraphrases some documents instead of quoting their status lines, and 83 claims these are declared statuses. | 81 l. 624–625, 631, 634; AI.2B 35 l. 3 (`BLOCKED`); AI.2B 36 l. 3 (`DEPENDENCY_UNDERSTOOD`); AI.3E 65 l. 3 (inventory); AI.3F 73 l. 3 (`AI_3F_BLOCKED_APPROVAL` decision) | Quote the exact status tokens (for example `BLOCKED — échec sur supabase_vault`, `DEPENDENCY_UNDERSTOOD — TOC 607/600 non résolu`). Mark entries without a status line as "pas de ligne de statut". List 73 separately as the gate decision. |
| F-04 | LOW | Line ranges are slightly off. The importer range omits chunk recreation (l. 103–113). `isRagEligibleMetadataV1` ends at l. 106. The Python validator is at l. 265–301, not l. 256–302. The §4.3 range "l. 4–17" does not cover `EligibilityDecisionV1.decision` (l. 38). | Importer l. 63–113; contract l. 88–106, 38; models.py l. 256–301 | Change to l. 63–113 (or "63–84 et 103–113"), l. 88–106, models.py l. 265–301, and "l. 4–17 et 36–43". |
| F-05 | LOW | The unique constraint is written `UQ_legal_chunk_embeddings_config`. The migration leaves it unquoted, so PostgreSQL stores it in lowercase, and the entity and repository use lowercase. | Migration l. 138; entity l. 213; repository l. 77 | Write `uq_legal_chunk_embeddings_config`, or note the case folding. |
| F-06 | LOW | The §4.3 enum table is incomplete for gates it relies on: extraction, OCR and segmentation statuses, and `extraction_method`. The "rag_eligible if and only if eligible" rule is enforced only in Python; TS only requires both to be true. | TS l. 9–11, 104, 179; Py l. 34–52, 87–92, 243 | Add the missing enums to table A. State where the if-and-only-if rule is enforced. |
| F-07 | LOW | "Miroir Python" overstates equivalence. The Python `chunk_is_eligible` and `embedding_is_current` rely on prior Pydantic validation and do not recompute parent and chunk eligibility as the TS functions do. | Py l. 338–355; TS l. 198, 215 | Add a note: "équivalent pour des objets validés par Pydantic; les fonctions TS recalculent toutes les portes". |
| F-08 | LOW | The proposed relationship edge (two FKs to `legal_source.id`) does not address the fact that the contract identifies related documents by a string `related_source_identifier` with no version. 83 §5 notes this; 81 does not. | 81 l. 143; TS l. 116–120; Py l. 133–138; 83 l. 66 | Add the mapping gap to the §3.2 relationship row and attach it to decision D-01/D-02. |
| F-09 | LOW | Omission, inferred from source only and not executed: the importer deletes chunks in place (l. 84) while embeddings reference chunks with `ON DELETE RESTRICT`. A re-import of a source whose chunks already have embeddings, or a cascading source deletion, would be blocked by the FK. This bears on the CASCADE→RESTRICT strategy. | Importer l. 84; migration `1794879000000` l. 137; `1794871317453` l. 26 | Mention this interaction in §3.2 as an input to the importer refactor decision. |
| F-10 | LOW | §9.1 attributes the export-time "no business tables" finding to report 36. Report 36 derives it from report 33; the export-time statement is in report 34. | 81 l. 471; AI.2B 36 l. 11, 20; AI.2B 34 l. 29 | Cite AI.2B 34 l. 29 (and 33 via 36). |
| F-11 | LOW | §1 objective 6 ("Autoriser, le cas échéant…") could be read as the dossier granting authorization. | 81 l. 30 (countered by l. 33 and §11.4) | Reword to "Recueillir, le cas échéant, l'autorisation distincte…". |

**Counts:** HIGH 0, MEDIUM 3, LOW 8.

No finding marks any claim in 81 as **Incorrect** about the code's behaviour or wiring. The only item rated Incorrect is the internal proposal-reference conflict (I1 / F-01).

## 8. Next step

1. The author of 81 applies F-01 to F-03, which are documentary only, and preferably F-04 to F-11. They then issue v1.2 or an erratum and update §16 and the revision report to list **all** changed sections.
2. Record a SHA-256 of the final dossier file, so that approvers can cite an exact revision. The workspace is not under version control.
3. The project owner designates the technical, legal, security/data and operations approvers. They review the dossier as a **proposal** and record D-01 to D-10 individually on the §11 forms.
4. The AI.2B.7B recovery objective (D-10) remains a separate decision, required before AI.3G. The archive and the rehearsal target must not be modified.
5. Until signed approvals and a separate local implementation authorization (§11.4) exist, the status stays **`AI_3F_BLOCKED_APPROVAL`**. No source is RAG-eligible. No schema, entity, migration, adapter, module wiring or test work is authorized by this audit.
