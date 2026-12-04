#!/usr/bin/env bash
# Private FastAPI AI engine in demo mode, loopback only (port 8000).
source "$(dirname "$0")/_common.sh"
cd "$ROOT/ai-engine"
# Derived 2011 constitutional text: off (see docs/legal-corpus/CONSTITUTION_ARTICLE_MAPPING.md).
# Local Creole translation of answers is off for the jury (slow, unreliable; see
# docs/final-audit/05): without OpenAI credit, Creole questions get a French
# answer with an explicit warning. Set AI_ENGINE_LOCAL_CREOLE_TRANSLATION=true to restore it.
export PYTHONIOENCODING=utf-8 HF_HUB_OFFLINE=1 AI_ENGINE_LOCAL_CREOLE_TRANSLATION="${AI_ENGINE_LOCAL_CREOLE_TRANSLATION:-false}"   AI_ENGINE_CONSTITUTION_AMENDMENT="${AI_ENGINE_CONSTITUTION_AMENDMENT:-false}"
exec .venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
