#!/usr/bin/env bash
# Stops the demo processes left listening on their ports (frontend 5174, API 3000,
# AI engine 8000). Closing a terminal on Windows can leave `node`/`python` running,
# which then blocks the next start. Ollama and the Docker database are left running
# (use `docker stop juripredict-demo-pg` to stop the database).
set -uo pipefail
for port in 5174 3000 8000; do
  pids="$(netstat -ano | awk -v p=":$port" '$2 ~ p"$" && $4 == "LISTENING" {print $5}' | sort -u)"
  if [ -z "$pids" ]; then
    echo "  [--] port $port : rien à arrêter"
    continue
  fi
  for pid in $pids; do
    if taskkill //PID "$pid" //T //F >/dev/null 2>&1; then
      echo "  [OK] port $port : processus $pid arrêté"
    else
      echo "  [!!] port $port : impossible d'arrêter le processus $pid"
    fi
  done
done
