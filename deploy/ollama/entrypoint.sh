#!/bin/sh
# Starts Ollama on loopback (shared network namespace) and pulls the model once;
# the model is kept in the "ollama" volume across restarts.
set -eu
export OLLAMA_HOST=127.0.0.1:11434
ollama serve &
SERVER=$!
until ollama list >/dev/null 2>&1; do sleep 1; done
ollama list | grep -q "^${OLLAMA_MODEL} " || ollama pull "$OLLAMA_MODEL"
wait "$SERVER"
