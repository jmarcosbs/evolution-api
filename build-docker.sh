export DOCKER_BUILDKIT=1
# pegue o short SHA pra tag imutável
SHORT_SHA=$(git rev-parse --short HEAD)

docker build -t sandrosalles/evolution-api:remove_dup_verification \
             -t sandrosalles/evolution-api:${SHORT_SHA} \
             .
