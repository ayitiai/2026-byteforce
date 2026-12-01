#!/usr/bin/env bash
# Starts the local demo database container and checks Ollama and its model.
source "$(dirname "$0")/_common.sh"
docker start juripredict-demo-pg >/dev/null
for _ in $(seq 1 30); do
  docker exec juripredict-demo-pg pg_isready -U postgres -d juripredict_demo_test >/dev/null 2>&1 && break
  sleep 2
done
docker exec juripredict-demo-pg pg_isready -U postgres -d juripredict_demo_test
curl -sf http://127.0.0.1:11434/api/tags | grep -q "\"${AI_ENGINE_OLLAMA_MODEL}\"" \
  && echo "Ollama: model ${AI_ENGINE_OLLAMA_MODEL} available" \
  || { echo "Ollama is not running or ${AI_ENGINE_OLLAMA_MODEL} is not pulled" >&2; exit 1; }
