#!/usr/bin/env bash
# Downloads (or resumes) the faster-whisper "small" model into a local folder
# used by AI_ENGINE_WHISPER_MODEL. Safe to re-run: curl resumes partial files.
set -euo pipefail
DEST="${1:-/c/Users/$USERNAME/AppData/Local/JuriPredict/whisper-small}"
mkdir -p "$DEST"
cd "$DEST"
for f in config.json tokenizer.json vocabulary.txt model.bin; do
  curl -fL --retry 10 --retry-delay 5 -C - -o "$f" "https://huggingface.co/Systran/faster-whisper-small/resolve/main/$f"
done
ls -la "$DEST"
