#!/bin/bash

# ==========================================
# Author:         Quach Dac Duc Manh
# Email:          quachdacducmanhk16@siu.edu.vn
# Phone:          +84 396 677 325
# -----------------------------------
# Created:        2026-12-25
# LastEditTime:   2026-12-25
# Version:        1.0
# Status:         New
# ==========================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
. "$SCRIPT_DIR/env-param.sh"

: "${CI_PERMISSION:?CI_PERMISSION is required}"
: "${REGISTRY_USER:?REGISTRY_USER is required}"
: "${IMAGE_REF:?IMAGE_REF is required}"

# Optional frontend build env: /home/gitlab-runner/vista-admin/.env
if [ -f "${ENV_FILE}" ]; then
    set -a
    . "${ENV_FILE}"
    set +a
fi

echo "=== Logging in to GitLab Container Registry ==="
docker logout registry.gitlab.com || true
echo "$CI_PERMISSION" | docker login registry.gitlab.com \
    -u "$REGISTRY_USER" --password-stdin

echo "=== Building Docker image: ${IMAGE_REF} ==="
docker build \
    --pull \
    --label "org.opencontainers.image.revision=${CI_COMMIT_SHA}" \
    --label "org.opencontainers.image.created=${BUILD_TIME}" \
    --label "org.opencontainers.image.source=${CI_PROJECT_URL}" \
    --build-arg "VITE_API_ENDPOINT=${VITE_API_ENDPOINT:-https://admin.newskyvista.vn}" \
    --build-arg "VITE_SITE_URL=${VITE_SITE_URL:-https://admin.newskyvista.vn}" \
    --build-arg "VITE_IMAGE_ENDPOINT=${VITE_IMAGE_ENDPOINT:-https://admin.newskyvista.vn}" \
    --build-arg "VITE_ONESIGNAL_APP_ID=${VITE_ONESIGNAL_APP_ID:-}" \
    -t "${IMAGE_REF}" \
    .

echo "=== Pushing image to registry ==="
docker push "${IMAGE_REF}"

echo "Docker image pushed successfully: ${IMAGE_REF}"
