#!/usr/bin/env bash
# React frontend (Vite, port 5174) wired to the local demo API. Supabase
# settings still come from frontend/.env.
source "$(dirname "$0")/_common.sh"
cd "$ROOT/frontend"
export VITE_API_BASE_URL=http://127.0.0.1:3000 VITE_USE_MOCKS=false VITE_VOICE_TRANSCRIPTION=server \
  VITE_ANSWER_TIMEOUT_MS=300000 VITE_AI_STREAMING=true VITE_VOICE_TTS=server VITE_VOICE_ENABLED=true VITE_DOCUMENT_ANALYSIS=false VITE_AVAILABLE_ENGINES=rag-fr,rag-ht \
  VITE_AVAILABLE_CORPORA=GLOBAL_MULTI_CORPUS_RAG,CONSTITUTIONAL_RAG,PENAL_RAG
exec npx vite --host localhost --port 5174 --strictPort
