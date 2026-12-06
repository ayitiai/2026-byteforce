# JuriPredict AI engine for a RunPod GPU pod: one container running
#   PostgreSQL 17 + pgvector (demo corpus, loopback only),
#   Ollama (qwen2.5:3b on the GPU, loopback only),
#   the FastAPI AI engine (port 8000, behind the RunPod HTTPS proxy, service token).
# Persistent data (database, Ollama models) lives on the pod volume /workspace.
#
# Build from the repository root, after the ai-engine image:
#   docker build -t juripredict-ai-engine ai-engine
#   docker build -f deploy/runpod/Dockerfile -t <registry>/juripredict-runpod:<tag> .
ARG AI_ENGINE_IMAGE=juripredict-ai-engine:latest
ARG OLLAMA_IMAGE=ollama/ollama:0.40.21

FROM ${OLLAMA_IMAGE} AS ollama
# The official image ships every GPU backend (/usr/lib/ollama: 3.3 GB
# compressed, one layer). Keep the CPU libraries at the top level and only the
# CUDA 12 backend, which runs on the NVIDIA drivers of Runpod GPU hosts; drop
# the other backends (CUDA 13, Vulkan, ...). The build fails, listing the real
# content, if the CUDA 12 backend is not where expected, instead of silently
# producing an image that falls back to the CPU.
ARG OLLAMA_GPU_BACKEND=cuda_v12
RUN set -e; cd /usr/lib/ollama; \
    if [ ! -d "$OLLAMA_GPU_BACKEND" ]; then echo "No $OLLAMA_GPU_BACKEND in /usr/lib/ollama:"; ls -la; exit 1; fi; \
    for d in */; do d="${d%/}"; [ "$d" = "$OLLAMA_GPU_BACKEND" ] || { echo "removing backend $d"; rm -rf "$d"; }; done; \
    du -sh /usr/lib/ollama "$OLLAMA_GPU_BACKEND"

FROM ${AI_ENGINE_IMAGE}
USER root

# PostgreSQL 17 + pgvector from Debian (trixie), without the default cluster:
# the cluster is created on the pod volume at first start.
RUN apt-get update \
 && apt-get install -y --no-install-recommends postgresql-common \
 && sed -i 's/^#\?\s*create_main_cluster.*/create_main_cluster = false/' /etc/postgresql-common/createcluster.conf \
 && apt-get install -y --no-install-recommends postgresql-17 postgresql-17-pgvector gosu ca-certificates \
 && rm -rf /var/lib/apt/lists/*

# Ollama runtime, pruned to the CPU libraries + the CUDA 12 backend (GPU driver
# injected by Runpod).
COPY --from=ollama /usr/bin/ollama /usr/bin/ollama
COPY --from=ollama /usr/lib/ollama /usr/lib/ollama
ENV NVIDIA_VISIBLE_DEVICES=all NVIDIA_DRIVER_CAPABILITIES=compute,utility \
    LD_LIBRARY_PATH=/usr/local/nvidia/lib:/usr/local/nvidia/lib64

# Versioned corpus snapshot and the same initialisation scripts as deploy/docker-compose.yml.
COPY deploy/corpus/demo-corpus.sql.gz deploy/corpus/MANIFEST.json /corpus/
COPY deploy/db/initdb/ /initdb/
COPY deploy/runpod/start.sh /start.sh
RUN chmod 0755 /start.sh /initdb/02-load-corpus.sh

ENV WORKSPACE=/workspace OLLAMA_MODEL=qwen2.5:3b \
    AI_ENGINE_DEMO_MODE=unverified_local_demo \
    AI_ENGINE_LOCAL_CREOLE_TRANSLATION=false \
    AI_ENGINE_CONSTITUTION_AMENDMENT=false
EXPOSE 8000
CMD ["/start.sh"]
