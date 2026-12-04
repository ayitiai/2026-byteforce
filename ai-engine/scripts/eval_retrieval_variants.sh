#!/usr/bin/env bash
# Retrieval-only evaluation (no LLM) of engine configurations: AI_ENGINE_CONSTITUTION_AMENDMENT x AI_ENGINE_GLOBAL_SPLIT.
# Usage (repository root): OUT=docs/legal-corpus/evidence/x.txt VARIANTS="false:balanced true:balanced" bash ai-engine/scripts/eval_retrieval_variants.sh
# Restarts the AI engine on port 8000 for each variant; log in .local-backups/engine-variant.log.
# Runs the admin "retrieval" evaluation for each engine configuration (no LLM call).
cd "$(dirname "$0")/../.."
set -a; . ./.env.demo; set +a
H="authorization: Bearer $AI_ENGINE_SERVICE_TOKEN"
OUT=${OUT:-docs/legal-corpus/evidence/retrieval_variants.txt}
: > "$OUT"
for variant in $VARIANTS; do
  set -- ${variant/:/ }
  pid=$(netstat -ano | awk '$2 ~ /:8000$/ && $4=="LISTENING" {print $5}' | head -1)
  [ -n "$pid" ] && taskkill //PID "$pid" //T //F >/dev/null 2>&1
  sleep 2
  (cd ai-engine && PYTHONIOENCODING=utf-8 HF_HUB_OFFLINE=1 AI_ENGINE_LOCAL_CREOLE_TRANSLATION=false \
     AI_ENGINE_CONSTITUTION_AMENDMENT=$1 AI_ENGINE_GLOBAL_SPLIT=$2 \
     .venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 > ../.local-backups/engine-variant.log 2>&1 &)
  until curl -sf http://127.0.0.1:8000/healthz >/dev/null && grep -q "demo_warm_up done" .local-backups/engine-variant.log; do sleep 2; done
  id=$(curl -s -X POST -H "$H" -H "content-type: application/json" http://127.0.0.1:8000/internal/v1/admin/rag/evaluations \
        -d "{\"name\":\"amendment=$1 split=$2\",\"kind\":\"retrieval\"}" | python -c "import json,sys;print(json.load(sys.stdin)['id'])")
  until curl -s -H "$H" http://127.0.0.1:8000/internal/v1/admin/rag/evaluations | python -c "import json,sys;j=[x for x in json.load(sys.stdin)['items'] if x['id']=='$id'][0];sys.exit(0 if j['status']!='running' else 1)"; do sleep 2; done
  curl -s -H "$H" http://127.0.0.1:8000/internal/v1/admin/rag/evaluations | python -c "
import json,sys;j=[x for x in json.load(sys.stdin)['items'] if x['id']=='$id'][0]
print('== amendment=$1 split=$2', j['status'], j['metrics'])
for c in j['cases']: print('  ',c['id'],c['expected'],c['retrieved'],c['rank'])" >> "$OUT"
done
echo done >> "$OUT"
