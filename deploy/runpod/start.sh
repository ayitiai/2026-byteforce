#!/usr/bin/env bash
# RunPod pod entrypoint. Starts PostgreSQL and Ollama on loopback, loads the
# corpus on the first start of an empty volume, then runs the AI engine on
# 0.0.0.0:8000 (reached only through the RunPod HTTPS proxy, service token
# required on every route except /healthz). If any process exits, the
# container stops so RunPod shows the failure instead of a half-working pod.
set -euo pipefail

: "${AI_ENGINE_SERVICE_TOKEN:?Set AI_ENGINE_SERVICE_TOKEN in the RunPod pod environment (use a RunPod secret).}"
WORKSPACE="${WORKSPACE:-/workspace}"
PGBIN=/usr/lib/postgresql/17/bin
# PostgreSQL lives on the container disk, not on the pod volume: the RunPod
# volume refuses chown, and PostgreSQL requires a data directory owned by its
# own user. The corpus (3.4 MB) is reloaded on each fresh container start.
PGROOT=/var/lib/juripredict
PGDATA="$PGROOT/pgdata"
DB=juripredict_demo_test
mkdir -p "$WORKSPACE" /var/run/postgresql "$PGROOT"
chown postgres:postgres /var/run/postgresql "$PGROOT"

# Database password: generated once per database cluster, never printed. The
# database only listens on 127.0.0.1, inside this container.
PWFILE="$PGROOT/.pg-password"
if [ ! -s "$PWFILE" ]; then
  (umask 077; head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' > "$PWFILE")
fi
chown postgres:postgres "$PWFILE"
DB_PASSWORD="$(cat "$PWFILE")"

pg() { gosu postgres "$PGBIN/pg_ctl" -D "$PGDATA" -w "$@"; }
if [ ! -s "$PGDATA/PG_VERSION" ]; then
  echo "First start: creating the database cluster on $PGDATA and loading the corpus"
  mkdir -p "$PGDATA" && chown postgres:postgres "$PGDATA" && chmod 700 "$PGDATA"
  gosu postgres "$PGBIN/initdb" -D "$PGDATA" -U postgres --auth-local=peer --auth-host=scram-sha-256 \
    --pwfile="$PWFILE" --encoding=UTF8 --locale=C.UTF-8 >/dev/null
  pg -o "-c listen_addresses=''" start >/dev/null
  gosu postgres psql -v ON_ERROR_STOP=1 -q -c "CREATE DATABASE $DB"
  gosu postgres psql -v ON_ERROR_STOP=1 -q -d "$DB" -f /initdb/01-prepare.sql
  gosu postgres env POSTGRES_USER=postgres POSTGRES_DB="$DB" /initdb/02-load-corpus.sh
  pg stop >/dev/null
fi
pg -o "-c listen_addresses=127.0.0.1" -l "$PGROOT/postgres.log" start >/dev/null
echo "PostgreSQL ready (127.0.0.1:5432)"

# Ollama on loopback; models persist on the volume.
export OLLAMA_HOST=127.0.0.1:11434 OLLAMA_MODELS="$WORKSPACE/ollama" OLLAMA_KEEP_ALIVE="${OLLAMA_KEEP_ALIVE:-30m}"
ollama serve > "$WORKSPACE/ollama.log" 2>&1 &
OLLAMA_PID=$!
until ollama list >/dev/null 2>&1; do sleep 1; done
ollama list | grep -q "^${OLLAMA_MODEL} " || ollama pull "$OLLAMA_MODEL"
echo "Ollama ready with $OLLAMA_MODEL"

export AI_ENGINE_DATABASE_URL="postgresql://postgres:${DB_PASSWORD}@127.0.0.1:5432/${DB}"
export AI_ENGINE_OLLAMA_BASE_URL="http://127.0.0.1:11434" AI_ENGINE_OLLAMA_MODEL="$OLLAMA_MODEL"
gosu engine python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --proxy-headers &
ENGINE_PID=$!

trap 'kill $ENGINE_PID $OLLAMA_PID 2>/dev/null; pg stop -m fast >/dev/null 2>&1' TERM INT
wait -n $ENGINE_PID $OLLAMA_PID
echo "A service stopped; shutting the pod container down" >&2
kill $ENGINE_PID $OLLAMA_PID 2>/dev/null || true
pg stop -m fast >/dev/null 2>&1 || true
exit 1
