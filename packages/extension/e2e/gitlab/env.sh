#!/usr/bin/env bash
export CONTAINER_ENGINE="${CONTAINER_ENGINE:-docker}"
export GITLAB_CONTAINER_NAME=diagit-gitlab
export GITLAB_PORT=8929
export GITLAB_URL="http://localhost:$GITLAB_PORT"
export GITLAB_IMAGE_TAG="${GITLAB_IMAGE_TAG:-latest}"
export GITLAB_ROOT_PASSWORD=diagit-e2e-Passw0rd
