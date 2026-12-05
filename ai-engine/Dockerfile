# JuriPredict private AI engine (FastAPI), demo mode. Build context: ai-engine/.
# Models are baked into the image at pinned revisions: the container runs with
# HF_HUB_OFFLINE=1 and never downloads at runtime.
FROM python:3.13-slim

# Tesseract (French) for scanned documents attached to a question.
RUN apt-get update \
 && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-fra \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt requirements-test.txt requirements-embedding.txt requirements-demo.txt ./
# CPU-only PyTorch (the default wheel bundles several GB of CUDA libraries).
RUN pip install --no-cache-dir torch==2.15.0 --index-url https://download.pytorch.org/whl/cpu \
 && pip install --no-cache-dir -r requirements-demo.txt

# Embedding model, same pinned revision as the indexed corpus (deploy/corpus/MANIFEST.json).
ARG E5_REVISION=fd1525a9fd15316a2d503bf26ab031a61d056e98
RUN python -c "from huggingface_hub import snapshot_download; snapshot_download('intfloat/multilingual-e5-small', revision='${E5_REVISION}', cache_dir='/models/hf', ignore_patterns=['onnx/*', 'openvino/*', '*.onnx', 'pytorch_model.bin'])"

# Speech-to-text (voice questions). Build with --build-arg WITH_WHISPER=false to skip (~480 MB).
ARG WITH_WHISPER=true
RUN if [ "$WITH_WHISPER" = "true" ]; then \
      python -c "from huggingface_hub import snapshot_download; snapshot_download('Systran/faster-whisper-small', local_dir='/models/whisper-small', allow_patterns=['config.json', 'tokenizer.json', 'vocabulary.txt', 'model.bin'])"; \
    fi

COPY app ./app
# Constitutional amendment crosswalk read at runtime (app/demo/constitution_versions.py).
COPY data/document-artifacts/constitution-amendment-crosswalk ./data/document-artifacts/constitution-amendment-crosswalk

ENV PYTHONUNBUFFERED=1 PYTHONIOENCODING=utf-8 HF_HUB_OFFLINE=1 \
    AI_ENGINE_EMBEDDING_MODEL_ID=intfloat/multilingual-e5-small \
    AI_ENGINE_EMBEDDING_MODEL_REVISION=${E5_REVISION} \
    AI_ENGINE_EMBEDDING_CACHE_DIR=/models/hf \
    AI_ENGINE_WHISPER_MODEL=/models/whisper-small

RUN useradd --create-home --uid 10001 engine
USER engine
# Loopback only: in the deployment stack the engine shares the database's
# network namespace and is reached by the backend on 127.0.0.1:8000.
CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"]
