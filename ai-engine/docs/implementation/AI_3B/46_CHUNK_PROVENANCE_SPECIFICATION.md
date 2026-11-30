# AI.3B — Chunk provenance and versioning

Every chunk inherits the identity of one immutable document version:

```text
source_identifier + source_sha256 + document_version
  -> document_id
  -> chunk_id + article_reference + page_start/page_end + language
     + extraction_method + text_sha256 + hash-bound chunk review
  -> embedding(chunk_id, source_sha256, document_version, chunk_sha256,
               embedding_model, model_revision)
```

`ChunkProvenanceV1` rejects invalid hashes and page ranges. `chunk_is_eligible` requires an eligible parent and exact match of source identifier, file hash, and document version, plus approved chunk evidence bound to the parent file. An embedding is current only when its chunk ID, source hash, document version, and text checksum match the current parent and chunk. Changing source bytes, document version, chunk text, chunking rules, or embedding model/revision requires a new derived record and re-review/re-embedding; stale embeddings must not be served.

## Persistence proposal

Treat acquired source versions, decisions, relationships, chunks, and embeddings as append-only records. A new file hash creates a new source-version record; it must not overwrite the old source or replace its chunks in place. Mark old versions/chunks ineligible through a reviewed status transition while retaining audit evidence. Never delete historical embeddings as a shortcut; exclude stale versions through joins and checksums, then perform separately reviewed retention cleanup if later needed.

Current NestJS import service upserts by title/type/jurisdiction/version and replaces chunks, while the embedding FK uses `ON DELETE RESTRICT`. This is not immutable-version behavior and may fail when embeddings exist. Do not use that importer as the approved production corpus workflow until a reviewed version-aware path exists. The schema changes are proposals in report 49; no migration is included in this phase.
