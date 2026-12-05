#!/usr/bin/env bash
set -euo pipefail

. "$(dirname "$0")/env.sh"

START_TIMEOUT_SECONDS=600

omnibus_config="
external_url '$GITLAB_URL'
prometheus_monitoring['enable'] = false
registry['enable'] = false
gitlab_kas['enable'] = false
gitlab_pages['enable'] = false
puma['worker_processes'] = 0
sidekiq['concurrency'] = 5
"

"$CONTAINER_ENGINE" run -d \
  --name "$GITLAB_CONTAINER_NAME" \
  --publish "$GITLAB_PORT:$GITLAB_PORT" \
  --shm-size 256m \
  --env GITLAB_ROOT_PASSWORD \
  --env GITLAB_OMNIBUS_CONFIG="$omnibus_config" \
  "docker.io/gitlab/gitlab-ce:$GITLAB_IMAGE_TAG" >/dev/null

echo "Waiting for GitLab ($GITLAB_IMAGE_TAG) at $GITLAB_URL, the first start takes several minutes..."
deadline=$((SECONDS + START_TIMEOUT_SECONDS))
until curl -fs -o /dev/null "$GITLAB_URL/users/sign_in"; do
  if [ "$("$CONTAINER_ENGINE" inspect --format '{{.State.Running}}' "$GITLAB_CONTAINER_NAME")" != true ]; then
    echo "The GitLab container stopped" >&2
    "$CONTAINER_ENGINE" logs --tail 50 "$GITLAB_CONTAINER_NAME" >&2
    exit 1
  fi
  if [ "$SECONDS" -ge "$deadline" ]; then
    echo "GitLab did not answer within ${START_TIMEOUT_SECONDS}s" >&2
    "$CONTAINER_ENGINE" logs --tail 50 "$GITLAB_CONTAINER_NAME" >&2
    exit 1
  fi
  sleep 5
done
echo "GitLab is up after ${SECONDS}s."
