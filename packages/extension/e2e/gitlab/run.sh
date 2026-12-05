#!/usr/bin/env bash
set -uo pipefail

gitlab_dir="$(cd "$(dirname "$0")" && pwd)"
. "$gitlab_dir/env.sh"
extension_dir="$gitlab_dir/../.."
log_file="$extension_dir/.output/gitlab-e2e/gitlab.log"

clean_up() {
  local exit_code=$?
  if [ "$exit_code" -ne 0 ]; then
    mkdir -p "$(dirname "$log_file")"
    "$CONTAINER_ENGINE" logs --tail 500 "$GITLAB_CONTAINER_NAME" >"$log_file" 2>&1
    echo "The GitLab log is in $log_file"
  fi
  if [ -n "${KEEP_GITLAB:-}" ]; then
    echo "KEEP_GITLAB is set: $GITLAB_CONTAINER_NAME keeps running, remove it with e2e/gitlab/stop.sh"
  else
    "$gitlab_dir/stop.sh"
  fi
}
trap clean_up EXIT

set -e
cd "$extension_dir"
"$gitlab_dir/stop.sh"
"$gitlab_dir/start.sh"
npx tsx "$gitlab_dir/seed.ts"
WDIO_GITLAB=1 WDIO_BROWSERS="${WDIO_BROWSERS:-chrome}" npx wdio run wdio.conf.ts
