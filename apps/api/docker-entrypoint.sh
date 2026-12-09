#!/bin/sh
set -e
cd /app
node database/scripts/migrate-dist.mjs
exec node apps/api/dist/index.js