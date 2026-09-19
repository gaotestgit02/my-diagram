#!/bin/sh
set -e
if [ -d "./drizzle" ]; then
  echo "Applying database migrations..."
  node dist/db/migrate.js
fi
exec node dist/index.js
