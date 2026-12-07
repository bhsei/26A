#!/bin/sh
# Lets the matching_readonly role sign in with MATCHING_DB_PASSWORD.
# Postgres runs this on the first start of an empty volume. The backend
# migration 20261203040200_matching_readonly_role grants the SELECT rights.
# Safe to rerun on an existing volume:
#   docker compose exec postgres sh /docker-entrypoint-initdb.d/10-matching-readonly.sh
set -eu

psql -v ON_ERROR_STOP=1 -v pw="$MATCHING_DB_PASSWORD" \
  -U "$POSTGRES_USER" -d "$POSTGRES_DB" <<'SQL'
SELECT 'CREATE ROLE matching_readonly NOLOGIN'
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'matching_readonly')
\gexec
ALTER ROLE matching_readonly LOGIN PASSWORD :'pw';
SQL
