#!/usr/bin/env bash
# Pre-demo check: every service is up, private services stay on loopback, the
# public API enforces authentication and the local models are loaded.
# Read-only: it changes nothing. Run it a few minutes before presenting.
source "$(dirname "$0")/_common.sh"
fail=0
ok() { printf '  [OK]    %s\n' "$1"; }
ko() { printf '  [ÉCHEC] %s\n' "$1"; fail=1; }

echo "Services"
docker exec juripredict-demo-pg pg_isready -U postgres -d juripredict_demo_test >/dev/null 2>&1 \
  && ok "PostgreSQL (127.0.0.1:55433)" || ko "PostgreSQL : lancer bash demo/start-infra.sh"
curl -sf -m 5 http://127.0.0.1:11434/api/tags | grep -q "\"${AI_ENGINE_OLLAMA_MODEL}\"" \
  && ok "Ollama + ${AI_ENGINE_OLLAMA_MODEL}" || ko "Ollama ou modèle absent"
curl -sf -m 5 http://127.0.0.1:8000/healthz >/dev/null \
  && ok "Moteur IA privé (127.0.0.1:8000)" || ko "Moteur IA : lancer bash demo/start-ai-engine.sh"
corpora="$(curl -sf -m 10 http://127.0.0.1:3000/api/v1/corpora || true)"
echo "$corpora" | grep -q '"demo":true' \
  && ok "API NestJS (127.0.0.1:3000), mode démo" || ko "API NestJS : lancer bash demo/start-backend.sh"
curl -sf -m 5 -o /dev/null http://localhost:5174/ \
  && ok "Frontend (http://localhost:5174)" || ko "Frontend : lancer bash demo/start-frontend.sh"

echo "Sécurité"
code="$(curl -s -m 10 -o /dev/null -w '%{http_code}' -X POST -H 'content-type: application/json' -d '{}' http://127.0.0.1:3000/api/v1/answers)"
[ "$code" = "401" ] && ok "Questions refusées sans connexion (401)" || ko "POST /api/v1/answers sans jeton a renvoyé $code (401 attendu)"
listen="$(netstat -ano 2>/dev/null | grep LISTEN)"
for port in 8000 3000 55433 11434; do
  echo "$listen" | grep -E "(0\.0\.0\.0|\[::\]):${port} " >/dev/null \
    && ko "Port ${port} ouvert sur toutes les interfaces (doit rester en 127.0.0.1)" \
    || ok "Port ${port} limité à la boucle locale"
done

echo "Modèles chargés"
curl -sf -m 5 http://127.0.0.1:11434/api/ps | grep -q "\"${AI_ENGINE_OLLAMA_MODEL}\"" \
  && ok "Qwen en mémoire (pas de temps de chargement à la première question)" \
  || ko "Qwen pas encore en mémoire : attendre « demo_warm_up done » dans le terminal du moteur IA"

echo
[ "$fail" = 0 ] && echo "Prêt pour la démonstration." || { echo "Corriger les points en échec avant la démonstration."; exit 1; }
