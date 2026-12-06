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

FROM ${AI_ENGINE_IMAGE}
USER root

# PostgreSQL 17 + pgvector from Debian (trixie), without the default cluster:
# the cluster is created on the pod volume at first start.
RUN apt-get update \
 && apt-get install -y --no-install-recommends postgresql-common \
 && sed -i 's/^#\?\s*create_main_cluster.*/create_main_cluster = false/' /etc/postgresql-common/createcluster.conf \
 && apt-get install -y --no-install-recommends postgresql-17 postgresql-17-pgvector gosu ca-certificates \
 && rm -rf /var/lib/apt/lists/*

# Ollama runtime with its bundled CUDA libraries (GPU driver injected by RunPod).
COPY --from=ollama /usr/bin/ollama /usr/bin/ollama
COPY --from=ollama /usr/lib/ollama /usr/lib/ollama
ENV NVIDIA_VISIBLE_DEVICES=all NVIDIA_DRIVER_CAPABILITIES=compute,utility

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
