#!/usr/bin/env bash
# Private FastAPI AI engine in demo mode, loopback only (port 8000).
source "$(dirname "$0")/_common.sh"
cd "$ROOT/ai-engine"
export PYTHONIOENCODING=utf-8 HF_HUB_OFFLINE=1
exec .venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
