# AI.3F — Dossier 81 revision report

**Phase status: `AI_3F_BLOCKED_APPROVAL` — unchanged**
**Dossier revised:** `81_AI_3F_FORMAL_APPROVAL_DOSSIER.md` v1.0 → v1.1 (`AI.3F-SCHEMA-PROPOSAL-1.1`)
**Input audit:** `82_AI_3F_DOSSIER_CONSISTENCY_AUDIT.md` (`READY_WITH_RESERVATIONS` on v1.0)
**Scope:** documentation-only, read-only repository inspection. Date: 2026-11-30.

## 1. Executive summary

Dossier 81 has been revised to address the documentary reservations raised by audit 82. Every entity name, table name, constraint and code reference added to 81 was checked against the source files listed in §2. Dossier 81 is written in French; the revision keeps that language for consistency. This report is in English.

Of the 82 reservations, the documentary ones (P1 naming/relationships/traceability, P2 vocabulary/references/recovery, P3 permission status) are resolved in the text. The decisions behind them are still open: the version model, the vocabulary and transitions, embedding freshness, reviewer authority, grants and the recovery objective all need human approval. No approval was created, simulated or inferred. No source is eligible. AI.3F remains blocked.

Two new code-level findings came out of the verification and are recorded in 81. Neither was changed:
- the `onDelete: 'CASCADE'` behaviour is pinned by a unit test (`legal-source-entities.spec.ts`);
- `RetrievalIntegrationService` and `RetrievalEligibilityService` are not registered in any NestJS module, and `RetrievalEligibilityLookup` has no implementation.

## 2. Documents and code inspected

**Reports:** AI.3F 73–82 (all); AI.3E 66, 67, 69, 72 (status/model passages); AI.3D 64; AI.3C 57; AI.3B 50; AI.2B 34 (both files numbered 34), 36.

**Code and migrations (read as source, not executed):**
- `backend/src/modules/legal-source/entities/legal-source.entity.ts`, `legal-source-chunk.entity.ts`, `legal-chunk-embedding.entity.ts`, `legal-source-entities.spec.ts`
- `backend/src/migrations/1794871317453-KnowledgeBaseModel.ts`, `1794873886182-LegalSourceFullTextSearch.ts`, `1794875000000-LegalSourceVerificationMetadata.ts`, `1794878000000-EnforceBackendOnlyDataAccess.ts`, `1794879000000-LegalChunkEmbeddings.ts`
- `backend/src/modules/legal-source/contracts/legal-document-metadata-v1.ts`
- `backend/src/modules/legal-source/retrieval-eligibility.service.ts`
- `backend/src/modules/legal-source/import/legal-source-import.service.ts`
- `backend/src/modules/legal-source/repository/legal-chunk-embedding.repository.ts`
- `backend/src/modules/legal-source/legal-source.module.ts`, `backend/src/modules/public-api/public-api.module.ts`
- `ai-engine/app/legal_metadata/models.py` (symbol locations)

**Not performed:** No database connection, migration, test run, container, dependency install or network call was made. Git history could not be inspected: `C:/workspace-development/juripredict-hackathon` is not a Git repository (`git status` → "not a git repository"), so this revision has no commit or diff trail.

## 3. Changes made to dossier 81

| Section | Change |
|---|---|
| Header | Version 1.1 and proposal reference `AI.3F-SCHEMA-PROPOSAL-1.1`; phase status restated as unchanged. |
| 3.2 | Added the "verified schema facts" subsection: the exact columns of `legal_source`, `legal_source_chunk` and `legal_chunk_embeddings`; the columns that are absent; the constraint names; the CASCADE behaviour pinned by a test; the importer's update-in-place and delete/recreate behaviour (l. 63–84); and the missing `chunk_checksum` filter in `getByChunk`. |
| 4.3 | Replaced the mixed term list with three parts: (A) the existing v1 contract enums; (B) the proposed extensions (`on_hold` state, revocation and decision-supersession events); (C) the transitions, which are unapproved. Flagged that `superseded` is already used as a legal status and as a relationship. |
| 5.2.1 (new) | Added an exact code-reference table mapping each V1 control ID to a function and line range. Also added two verified limits: embedding freshness does not cover preprocessing/chunker versions, and the lookup and services are not wired into any module. |
| 7.1 | States that the permission matrix is normative and proposed, not observed. Cites the RLS/REVOKE migrations and the `BYPASSRLS` finding in AI.3E 69. |
| 9.1 | Added the reference to report 36, the cause classification (a target capability gap, not archive corruption), the TOC 607/600 discrepancy, the Vault key limitation and the fact that there were no business tables at export time. |
| 14 | Replaced the generic register with exact relative paths and the declared status of each document, including AI.3B, AI.3C, AI.3D 61/63/64, AI.3E 65–72, 82 and 83. Flagged the duplicate number 34 in AI_2B. |
| 16 (new) | Added the revision history. Any approval must cite v1.1. |

Unchanged on purpose: §§1–2, 3.1, 3.3, 4.1–4.2, 4.4, 5.1, 5.3, 6, 7.2–7.3, 8, 9.2–9.3, and 10–13. The approval forms in §11 stay blank, and the D-01…D-10 decisions all stay "En attente".

## 4. Audit 82 reservations resolved (documentary level)

| 82 item | Resolution in 81 v1.1 | Evidence |
|---|---|---|
| P1 — `legal_source_version` vs "row = version" | Already handled in the v1.0 text in the repository: it is presented as a rejected alternative, and `legal_source_version_relationship` is listed as proposed. Verified as still accurate. | §3.2 "Choix de version documentaire"; AI.3E 66/68 |
| P1 — chunk/embedding naming, cascade | Real names were used and checked against the migrations. CASCADE is documented, together with the test that pins it. | `1794871317453` l. 26; `legal-source-entities.spec.ts` |
| P1 — eligibility traceability (consolidation, relationships, hash-bound evidence, freshness) | Exact function and line references added in §5.2.1. The freshness gap (preprocessing/chunker) is stated explicitly. | `legal-document-metadata-v1.ts` l. 88–114, 193–226 |
| P2 — states vs events | §4.3 rewritten into contract enums, proposed extensions and transitions. | contract l. 4–17 |
| P2 — precise AI.3B/C/D/E references | §14 rewritten with exact paths. | file listing |
| P2 — report 36 and TOC uncertainty | §9.1 extended. | `36_BACKUP_DEPENDENCY_ANALYSIS.md` l. 9–20 |
| P3 — permission matrix status | §7.1 note added. | AI.3E 69 l. 7; migrations 1794878000000, 1794879000000 |

## 5. Reservations remaining

These are **decisions**, not editing tasks. Each needs a named human owner.

1. **Version model (D-01/D-02):** "row = immutable version" is proposed, not approved. The current importer mutates rows, and the CASCADE FK is pinned by a test.
2. **Relationship persistence:** `legal_source_version_relationship` is proposed only. The contract stores relationships by `related_source_identifier` (a string), not by a version FK, so the mapping has to be decided.
3. **Vocabulary and transitions (D-04):** `on_hold`, revocation and decision supersession are not in contract v1. Adopting them needs a contract version change or an explicit mapping. The `superseded` term collision is unresolved.
4. **Embedding freshness (D-07/D-08):** it is undecided whether `preprocessing_version` and `chunker_version` should join the freshness identity. `getByChunk` must also be bound to `chunk_checksum`; that is a code change that requires authorization.
5. **Reviewer authority (D-05):** no `legal:approve` or `legal:revoke` permission exists, and no reviewer has been designated.
6. **Grants/RLS (D-06):** no least-privilege roles exist, and the runtime identity is reported as `BYPASSRLS`.
7. **Recovery objective (D-10):** the Vault and Supabase control-plane scope is undefined, the TOC 607/600 gap is unexplained, and no compatible rehearsal target exists.
8. **Unwired services:** registering the revalidator or integration service is implementation work and is out of scope.
9. **Process gap:** the project directory is not under version control, so approvals cannot be tied to a commit hash. An approver can only cite the document version (1.1) and date. A checksum of the file at approval time is recommended.

## 6. Entity and relationship verification

| Name in 81 | Kind | Verified? | Source |
|---|---|---|---|
| `LegalSource` / `public.legal_source` | Implemented | Yes | entity + `1794871317453`, `1794875000000` |
| `LegalSourceChunk` / `public.legal_source_chunk` | Implemented | Yes; FK column is literally `"source-id"`; `searchVector` generated column unmapped | entity + `1794871317453`, `1794873886182` |
| `LegalChunkEmbedding` / `public.legal_chunk_embeddings` | Implemented | Yes; table name plural | entity + `1794879000000` |
| `LegalSourceReviewDecision` / `legal_source_review_decision` | Proposed | Confirmed absent (no entity, no migration) | AI.3E 66/67 |
| `LegalSourceReviewEvidence` / `legal_source_review_evidence` | Proposed | Confirmed absent | AI.3E 66 |
| `LegalSourceVersionRelationship` / `legal_source_version_relationship` | Proposed | Confirmed absent | AI.3E 66 |
| `LegalSourceVersion`, `LegalChunk`, `LegalEmbedding`, `LegalChunkReviewDecision` | Not used | Confirmed absent; documented as abandoned aliases | — |

| Relationship | Current state |
|---|---|
| source 1 → 0..N chunk | Implemented; FK `ON DELETE CASCADE` |
| chunk 1 → 0..N embedding | Implemented; FK `ON DELETE RESTRICT`; unique on config + checksum |
| source → decision → evidence | Proposed |
| chunk → decision (optional `chunk_id`) | Proposed |
| version ↔ version relationship edge | Proposed |
| embedding → source hash/version | Missing; not persisted |

## 7. Eligibility control traceability

| Control | Implemented (in memory) | Partially implemented | Proposed | Missing | Human approval required |
|---|---|---|---|---|---|
| V1-PROV | Contract gate (l. 88–105) | — | Persistence | Per-source evidence | Legal/provenance per source |
| V1-HASH | Format + match checks | — | `sourceSha256` column | Persisted hash | Authenticity review |
| V1-LEGAL (incl. consolidation, relations) | Contract + revalidator dates/status | Legacy `inForce`/dates exist, but are not equivalent | Relationship table | Persisted status/relations | Legal semantics + each source |
| V1-DEC | Contract enums | — | Decision table, states/events | Table, route, service | Legal (vocabulary), security (authority) |
| V1-REV | — | — | Monotonic revision (AI.3E 67) | All | Engineering + legal/security |
| V1-EVID | `isApproved`/`hashBound` (l. 107–114) | — | Evidence table | Rows, storage | Legal sufficiency |
| V1-EXT | Contract gate | — | Status columns | Quality artefacts | Quality review per source |
| V1-CHUNK | `isChunkEligibleMetadataV1` (l. 193–208), revalidator | Chunk table exists without provenance | Provenance columns | Hash/pages/review | Corpus reviewer |
| V1-EMB | `isEmbeddingCurrentMetadataV1` (l. 210–226) | Embedding checksum persisted; `getByChunk` ignores it | Source hash/version binding | Persisted binding | Engineering |
| V1-MODEL | Model/revision comparison | Config persisted but not in contract | Decide freshness identity | — | AI/engineering |
| V1-FAIL | `revalidate` (l. 41–75) | Unit-tested per AI.3D 64 (not rerun) | DB adapter | Adapter, module wiring, DB tests | Implementation authorization |

## 8. Approval readiness assessment

Dossier 81 v1.1 is **ready for initial human review as a proposal**. Audit 82's documentary reservations are addressed, and the remaining items are presented explicitly as decisions.

It is **not** an approved schema and does not authorize implementation. None of the conditions in §12 of 81 is met:
- no exact revision has been signed;
- no technical, legal or security approval has been recorded;
- no local implementation authorization has been granted.

**Status: `AI_3F_BLOCKED_APPROVAL`.**

An independent re-audit of v1.1 (in the style of report 82) is recommended before signatures are collected. This report was written by the same agent that made the revision.

## Erratum (added with dossier 81 v1.2, after independent audit 84)

This erratum corrects statements in this report. It does not rewrite them.

- **§1 and §4, P1 row ("Already handled in the v1.0 text in the repository"): withdrawn as unverifiable.**
  - Audit 82 describes a v1.0 whose §3.2 listed `legal_source_version`, `legal_chunk` and `legal_embedding` as entities.
  - The text found at the start of this revision already contained the rewritten §3.2 entity table, the "Choix de version documentaire" subsection, the relationship table and the full §5.2 matrix.
  - No v1.0 copy or version history existed, so whether and when those parts changed after audit 82 cannot be established.
  - They should be treated as revised since the v1.0 audited by 82. Dossier 81 §16 now records this.
- **§3, row 14 ("the declared status of each document"): overclaim.** Several entries paraphrased the documents instead of quoting their status lines. Examples: report 35 says `BLOCKED`, report 36 says `DEPENDENCY_UNDERSTOOD`, and report 73 is a gate decision. Dossier 81 v1.2 §14 quotes them verbatim.
- **§1 ("every … reference … was checked"): partially inaccurate.** The following were slightly wrong and are corrected in 81 v1.2:
  - the importer range;
  - the end line of `isRagEligibleMetadataV1`;
  - the Python validator range;
  - the enum line range;
  - the case of `uq_legal_chunk_embeddings_config`.
- **Audit 84's own line numbers:** some were also wrong. The migration FK and unique constraint are at l. 38–41, not l. 137–139, and the entity `@Unique` is at l. 16, not l. 213. The 81 v1.2 corrections use line numbers re-verified against the source files.

## 9. Exact next actions

1. **Project owner:** designate the technical, legal, security/data and operations approvers named in 81 §10.
2. **Optional, documentation-only:** run an independent consistency audit of 81 v1.1 to confirm this revision.
3. **Approvers:** review 81 v1.1 and record decisions D-01…D-10 using the §11 forms. Cite the version and the file checksum.
4. **Operations owner:** separately, define the AI.2B.7B recovery objective (D-10) before any AI.3G work. Do not modify the archive or the retained rehearsal target.
5. **Process:** place the project under version control, with authorization, so that approvals and later implementation can be tied to commits.
6. Only after D-01…D-09 are recorded: request explicit, isolated local implementation authorization (81 §11.4).
