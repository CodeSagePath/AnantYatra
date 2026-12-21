#!/usr/bin/env bash
# Fresh throwaway DB per run; Valhalla points at a closed port so tests never need Docker.
set -euo pipefail
cd "$(dirname "$0")/.."

export DATABASE_URL="file:./test.db"            # resolves to prisma/test.db
export JWT_SECRET="test-secret-test-secret-test-secret-0001"
export ROUTING_HOST="http://127.0.0.1:9"
export AI_PLANNER_ENABLED="false"
export NODE_ENV="test"

rm -f prisma/test.db prisma/test.db-journal
npx prisma db push --skip-generate --force-reset > /dev/null

node --import tsx --test --test-concurrency=1 \
  'src/tests/**/*.test.ts' 'src/services/**/*.test.ts'

