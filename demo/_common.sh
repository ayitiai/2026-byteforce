# Shared helpers for the local hackathon demo scripts (Git Bash).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT/.env.demo"
if [ ! -f "$ENV_FILE" ]; then
  echo "Missing $ENV_FILE (local secrets for the demo; see demo/README.md)." >&2
  exit 1
fi
set -a
# shellcheck disable=SC1090
. "$ENV_FILE"
set +a
