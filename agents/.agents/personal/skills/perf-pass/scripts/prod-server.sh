#!/usr/bin/env bash
# Run a Rails checkout the way production runs it: precompiled assets, eager loading, Thruster
# (compression, asset caching) in front, and a snapshot of a development database.
# Usage: prod-server.sh <checkout-dir> <port> [<checkout-with-the-dev-db>]
#   Serves http://localhost:<port> (Thruster) over Puma on <port>+1. Run it in the background.
#   SKIP_PREP=1 reuses the last precompile and database snapshot (a Ruby-only change).
#   PERF_ENV="NAME=value ..." adds the app's own switches. Production's config.hosts must let
#   localhost in: sagyocafe used PERF_ENV="SITE_OPEN=on SAGYOCAFE_STAGING_HOST=localhost".
# The snapshot assumes SQLite at storage/development.sqlite3 and storage/production.sqlite3.
set -euo pipefail
dir=$(cd "$1" && pwd); port=$2
src=$(cd "${3:-$1}" && pwd)
cd "$dir"
export RAILS_ENV=production RAILS_LOG_LEVEL=warn OTEL_SDK_DISABLED=true \
  SECRET_KEY_BASE=perf-local-not-a-secret-perf-local-not-a-secret-perf-local-not-a-secret
for kv in ${PERF_ENV:-}; do export "${kv?}"; done
if [ -z "${SKIP_PREP:-}" ]; then
  mise exec -- bundle install --quiet
  mkdir -p storage
  sqlite3 "$src/storage/development.sqlite3" ".backup storage/production.sqlite3"
  [ "$src" = "$dir" ] || rsync -a --exclude '*.sqlite3*' "$src/storage/" storage/
  rm -rf public/assets
  SECRET_KEY_BASE_DUMMY=1 mise exec -- bin/rails assets:precompile >/dev/null
  mise exec -- bin/rails db:prepare >/dev/null
fi
export HTTP_PORT=$port TARGET_PORT=$((port + 1)) THRUSTER_HTTP_PORT=$port THRUSTER_TARGET_PORT=$((port + 1))
exec mise exec -- bin/thrust bin/rails server -p $((port + 1)) -b 127.0.0.1
