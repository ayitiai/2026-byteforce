#!/usr/bin/env bash
# Loads the versioned demo corpus (schema "demo": sources, passages, embeddings)
# into the Supabase database used by the backend deployed on Render.
#
# Why: in demo mode the backend checks every citation returned by the AI
# engine against demo.chunk / demo.source in ITS OWN database. The AI engine on
# RunPod is loaded from the same snapshot, so chunk ids match exactly.
#
# Run it yourself, once, from the repository root (Git Bash), with Docker:
#   SUPABASE_DB_URL='postgresql://postgres.<ref>:<password>@<host>:5432/postgres' \
#   PG_SSL_CA_PATH='C:/certs/prod-ca-2021.crt' \
#   bash deploy/supabase/load-demo-corpus.sh
#
# Safety: TLS verify-full with the Supabase CA; refuses to run if schema "demo"
# already exists (nothing is overwritten); the snapshot checksum and the
# counts are checked; API roles get no access (schema not exposed, RLS on,
# privileges revoked). The rows keep their unreviewed / not_verified status.
set -euo pipefail
export MSYS_NO_PATHCONV=1
: "${SUPABASE_DB_URL:?Set SUPABASE_DB_URL (Supabase > Connect > Session pooler or direct connection)}"
: "${PG_SSL_CA_PATH:?Set PG_SSL_CA_PATH to the Supabase CA file prod-ca-2021.crt}"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
SNAPSHOT="$HERE/corpus/demo-corpus.sql.gz"

EXPECTED="$(sed -n 's/.*"sha256": *"\([0-9a-f]\{64\}\)".*/\1/p' "$HERE/corpus/MANIFEST.json" | head -1)"
[ "$(sha256sum "$SNAPSHOT" | cut -d' ' -f1)" = "$EXPECTED" ] || { echo "Snapshot checksum mismatch: refusing." >&2; exit 1; }

psql_remote() {
  docker run --rm -i -v "$PG_SSL_CA_PATH:/ca.crt:ro" -e PGSSLMODE=verify-full -e PGSSLROOTCERT=/ca.crt \
    postgres:17-alpine psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -q "$@"
}

[ "$(psql_remote -At -c "SELECT count(*) FROM pg_namespace WHERE nspname = 'demo'")" = "0" ] \
  || { echo "Schema demo already exists in this database: nothing was changed. Review it before dropping it manually." >&2; exit 1; }
VECTOR_SCHEMA="$(psql_remote -At -c "SELECT extnamespace::regnamespace FROM pg_extension WHERE extname = 'vector'")"
[ "$VECTOR_SCHEMA" = "extensions" ] \
  || { echo "pgvector must be enabled in schema 'extensions' (found: '${VECTOR_SCHEMA:-not installed}'). Enable it in Supabase > Database > Extensions." >&2; exit 1; }

echo "Loading the demo corpus into Supabase (single transaction)..."
# transaction_timeout only exists from PostgreSQL 17 (older Supabase projects run 15).
gunzip -c "$SNAPSHOT" | sed '/^SET transaction_timeout/d' | psql_remote --single-transaction
psql_remote -c "
  REVOKE ALL ON SCHEMA demo FROM PUBLIC, anon, authenticated;
  REVOKE ALL ON ALL TABLES IN SCHEMA demo FROM PUBLIC, anon, authenticated;
  ALTER TABLE demo.source ENABLE ROW LEVEL SECURITY;
  ALTER TABLE demo.chunk ENABLE ROW LEVEL SECURITY;
  ALTER TABLE demo.embedding ENABLE ROW LEVEL SECURITY;"

psql_remote -At -F' ' -c "SELECT s.source_key, count(DISTINCT c.id), count(e.chunk_id)
    FROM demo.source s JOIN demo.chunk c ON c.source_id = s.id LEFT JOIN demo.embedding e ON e.chunk_id = c.id
   GROUP BY 1 ORDER BY 1" | while read -r key chunks embeddings; do
  grep -q "\"source_key\" : \"$key\"[^}]*\"chunks\" : $chunks, \"embeddings\" : $embeddings" "$HERE/corpus/MANIFEST.json" \
    || { echo "Counts for $key do not match MANIFEST.json" >&2; exit 1; }
  echo "Loaded in Supabase: $key — $chunks passages"
done
