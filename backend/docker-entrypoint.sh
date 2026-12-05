#!/bin/sh
# Container entrypoint: applies the committed TypeORM migrations, then starts
# the API. Migrations run only against the stack's own database: a loopback
# host and a database name ending in _test, the same identity rule as
# scripts/test-database.mjs. Any other DATABASE_URL (e.g. a hosted Supabase
# project) is left untouched: its migrations are applied by the team, not here.
set -eu
case "${DATABASE_URL:-}" in
  postgresql://*@127.0.0.1:*/*_test|postgres://*@127.0.0.1:*/*_test)
    node ./node_modules/typeorm/cli.js migration:run -d dist/database/data-source.js ;;
  *)
    echo "DATABASE_URL is not the stack's loopback *_test database: migrations skipped." ;;
esac
exec node dist/main
