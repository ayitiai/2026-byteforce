#!/usr/bin/env bash
# Regenerates the versioned demo corpus snapshot from the local demo database
# (container juripredict-demo-pg): schema "demo" only (sources, passages,
# E5 embeddings). No application data, no users, no secrets.
#
# Usage (repository root, Git Bash):  bash deploy/corpus/export-corpus.sh
# Then commit deploy/corpus/demo-corpus.sql.gz and deploy/corpus/MANIFEST.json.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
CONTAINER="${DEMO_PG_CONTAINER:-juripredict-demo-pg}"
DB="${DEMO_PG_DB:-juripredict_demo_test}"
psql_q() { docker exec "$CONTAINER" psql -U postgres -d "$DB" -At -F'|' -c "$1"; }

docker exec "$CONTAINER" pg_dump -U postgres -d "$DB" --schema=demo --no-owner --no-privileges \
  | gzip -9 -n > "$HERE/demo-corpus.sql.gz"
SHA="$(sha256sum "$HERE/demo-corpus.sql.gz" | cut -d' ' -f1)"
BYTES="$(wc -c < "$HERE/demo-corpus.sql.gz" | tr -d ' ')"

SOURCES="$(psql_q "SELECT json_agg(json_build_object('source_key', source_key, 'corpus_id', corpus_id,
  'source_sha256', source_sha256, 'extraction_method', extraction_method, 'review_status', review_status,
  'legal_verification', legal_verification, 'chunks', chunks, 'embeddings', embeddings) ORDER BY source_key)
  FROM (SELECT s.*, (SELECT count(*) FROM demo.chunk c WHERE c.source_id = s.id) AS chunks,
               (SELECT count(*) FROM demo.embedding e JOIN demo.chunk c ON c.id = e.chunk_id WHERE c.source_id = s.id) AS embeddings
          FROM demo.source s) x")"
MODEL="$(psql_q "SELECT json_build_object('model', embedding_model, 'revision', model_revision, 'preprocessing', preprocessing_version, 'dimensions', 384)
  FROM demo.embedding LIMIT 1")"
PG="$(psql_q "SELECT current_setting('server_version_num')::int / 10000")"
VECTOR="$(psql_q "SELECT extversion FROM pg_extension WHERE extname = 'vector'")"

cat > "$HERE/MANIFEST.json" <<EOF
{
  "file": "demo-corpus.sql.gz",
  "sha256": "$SHA",
  "bytes": $BYTES,
  "exported_on": "$(date -u +%Y-%m-%d)",
  "content": "pg_dump --schema=demo (sources, passages, embeddings) of the hackathon demo index",
  "postgres_major": $PG,
  "pgvector": "$VECTOR",
  "embedding": $MODEL,
  "legal_status": "unreviewed / not legally verified (enforced by CHECK constraints)",
  "sources": $SOURCES
}
EOF
echo "Snapshot written: $HERE/demo-corpus.sql.gz ($BYTES bytes, sha256 $SHA)"
