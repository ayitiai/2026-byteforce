#!/usr/bin/env bash
# First start only: verifies the versioned corpus snapshot against its manifest
# (SHA-256), loads it into schema "demo", then checks the passage and embedding
# counts per source. Any mismatch stops the database initialisation.
set -euo pipefail
CORPUS_DIR=/corpus
FILE="$CORPUS_DIR/demo-corpus.sql.gz"
EXPECTED="$(sed -n 's/.*"sha256": *"\([0-9a-f]\{64\}\)".*/\1/p' "$CORPUS_DIR/MANIFEST.json" | head -1)"
ACTUAL="$(sha256sum "$FILE" | cut -d' ' -f1)"
if [ -z "$EXPECTED" ] || [ "$EXPECTED" != "$ACTUAL" ]; then
  echo "Corpus snapshot checksum mismatch (expected ${EXPECTED:-none}, got $ACTUAL): refusing to load." >&2
  exit 1
fi
gunzip -c "$FILE" | psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -q

# Counts must match the manifest exactly ("chunks" : N, "embeddings" : N per source).
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -At -F' ' -c "
  SELECT s.source_key, count(DISTINCT c.id), count(e.chunk_id)
    FROM demo.source s JOIN demo.chunk c ON c.source_id = s.id LEFT JOIN demo.embedding e ON e.chunk_id = c.id
   GROUP BY 1 ORDER BY 1" | while read -r key chunks embeddings; do
  grep -q "\"source_key\" : \"$key\"[^}]*\"chunks\" : $chunks, \"embeddings\" : $embeddings" "$CORPUS_DIR/MANIFEST.json" \
    || { echo "Corpus counts for $key ($chunks passages, $embeddings embeddings) do not match MANIFEST.json" >&2; exit 1; }
  echo "Corpus loaded: $key — $chunks passages, $embeddings embeddings"
done
