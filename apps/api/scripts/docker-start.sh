#!/bin/sh
# Start-up of the production container (ADR 0010).
#
# 1. Apply committed database migrations. Fails -> container does not start.
# 2. Import the curated content and its pictures (ADR 0007, 0008). Both are
#    idempotent; a deploy with new curated data publishes it. Skip with
#    CURATED_IMPORT=off, e.g. while restoring a backup.
# 3. Start the API, which also serves the web app.
set -eu
cd /app/apps/api

echo "[start] Applying database migrations"
../../node_modules/.bin/prisma migrate deploy --schema prisma/schema.prisma

if [ "${CURATED_IMPORT:-on}" = "off" ]; then
  echo "[start] CURATED_IMPORT=off: skipping curated import"
else
  echo "[start] Importing curated content"
  node dist/curated/cli.js
  echo "[start] Importing curated images"
  node dist/curated/images/cli.js
fi

echo "[start] Starting API"
exec node dist/main.js
