#!/usr/bin/env bash
# Prueba las migraciones de Supabase en un Postgres 15+ normal.
# Uso: DATABASE_URL=postgres://usuario@host:puerto/postgres supabase/tests/run.sh
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
url="${DATABASE_URL:?Define DATABASE_URL}"
db="hogarin_test_$$"
psql "$url" -q -v ON_ERROR_STOP=1 -c "create database $db"
trap 'psql "$url" -q -c "drop database if exists $db with (force)"' EXIT
testurl="${url%/*}/$db"
psql "$testurl" -q -v ON_ERROR_STOP=1 -f "$here/stub.sql"
for f in "$here"/../migrations/*.sql; do
  psql "$testurl" -q -v ON_ERROR_STOP=1 -f "$f"
done
psql "$testurl" -q -v ON_ERROR_STOP=1 -o /dev/null -f "$here/tests.sql" 2>&1 | sed "s/^psql:[^ ]* NOTICE:  /  /"
