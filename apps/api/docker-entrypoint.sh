#!/bin/sh
set -e
if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL is required" >&2
  exit 1
fi
if [ -d "./drizzle" ]; then
  echo "Applying database migrations..."
  node dist/db/migrate.js
fi
exec node dist/index.js
