#!/usr/bin/env bash
set -euo pipefail

. "$(dirname "$0")/env.sh"

"$CONTAINER_ENGINE" rm --force --volumes "$GITLAB_CONTAINER_NAME" >/dev/null 2>&1 || true
