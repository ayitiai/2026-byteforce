#!/usr/bin/env bash
# Public NestJS API in demo mode (port 3000). Overrides only the variables the
# demo needs; backend/.env keeps providing Supabase Auth settings.
source "$(dirname "$0")/_common.sh"
cd "$ROOT/backend"
export DATABASE_URL="$AI_ENGINE_DATABASE_URL" DB_HOST=127.0.0.1 DB_PORT=55433 DB_USER=postgres \
  DB_PASSWORD="$POSTGRES_PASSWORD" DB_DATABASE=juripredict_demo_test DB_SSL=false DB_SSL_CA_PATH= \
  NODE_ENV=development HOST=127.0.0.1 PORT=3000 CORS_ORIGINS=http://localhost:5174 \
  AI_ENGINE_BASE_URL=http://127.0.0.1:8000 AI_ENGINE_ALLOWED_HOSTS=127.0.0.1 AI_ENGINE_ALLOWED_PORTS=8000 \
  AI_ENGINE_ALLOW_LOCALHOST=true AI_ENGINE_ANSWER_TIMEOUT_MS=300000 AI_ENGINE_ANALYSIS_TIMEOUT_MS=120000 \
  AI_STREAMING_ENABLED="${AI_STREAMING_ENABLED:-false}"
exec npx nest start
