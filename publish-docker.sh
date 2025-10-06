#!/usr/bin/env bash
set -euo pipefail

GHCR_TOKEN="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"

# 2) Dono (usuário/org do GitHub) e nome da imagem
GHCR_OWNER="sandro-salles"            # seu usuário GitHub (minúsculo)
IMAGE_NAME="evolution-api"

# 3) Tag local que você já buildou
SRC_IMAGE_LOCAL="sandrosalles/evolution-api"   # nome local usado no docker build
SRC_TAG="remove_dup_verification"

# 4) Tags de destino no GHCR
DST_REG="ghcr.io"
DST_IMAGE="${DST_REG}/${GHCR_OWNER}/${IMAGE_NAME}"
DST_TAG_MAIN="${SRC_TAG}"
DST_TAG_SHA="${DST_TAG_SHA:-$(git rev-parse --short HEAD 2>/dev/null || echo "manual")}"

# ========= Login =========
echo "$GHCR_TOKEN" | docker login ghcr.io -u "$GHCR_OWNER" --password-stdin

# ========= Tag & Push =========
docker tag "${SRC_IMAGE_LOCAL}:${SRC_TAG}" "${DST_IMAGE}:${DST_TAG_MAIN}"
docker tag "${SRC_IMAGE_LOCAL}:${SRC_TAG}" "${DST_IMAGE}:${DST_TAG_SHA}"

docker push "${DST_IMAGE}:${DST_TAG_MAIN}"
docker push "${DST_IMAGE}:${DST_TAG_SHA}"

echo "✅ Publicado:"
echo "  - ${DST_IMAGE}:${DST_TAG_MAIN}"
echo "  - ${DST_IMAGE}:${DST_TAG_SHA}"
