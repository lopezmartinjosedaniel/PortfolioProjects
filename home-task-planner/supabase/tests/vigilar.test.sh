#!/usr/bin/env bash
# Prueba de vigilar.sh (0.90.5): con las migraciones, todo bien; si una tabla pierde la RLS o
# alguien sin sesión puede leerla, sale con error y lo dice.
# Uso: DATABASE_URL=postgres://usuario@host:puerto/postgres supabase/tests/vigilar.test.sh
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
url="${DATABASE_URL:?Define DATABASE_URL}"
db="hogarin_vig_$$"
trap 'psql "$url" -q -c "drop database if exists $db with (force)" >/dev/null 2>&1' EXIT
psql "$url" -q -v ON_ERROR_STOP=1 -c "create database $db"
v="${url%/*}/$db"
psql "$v" -q -v ON_ERROR_STOP=1 -f "$here/stub.sql" >/dev/null 2>&1
for f in "$here"/../migrations/*.sql; do
  PGOPTIONS=--client-min-messages=error psql "$v" -q -v ON_ERROR_STOP=1 -f "$f" >/dev/null
done
DATABASE_URL="$v" "$here/../vigilar.sh" >/dev/null || { echo "FALLA: la vigilancia falla con un servidor sano"; exit 1; }
echo '  ok · un servidor sano pasa la vigilancia'
psql "$v" -q -c "alter table public.tasks disable row level security; grant select on public.rooms to anon"
if out="$(DATABASE_URL="$v" "$here/../vigilar.sh")"; then echo "FALLA: no ha visto la tabla sin RLS"; exit 1; fi
printf '%s\n' "$out" | grep -q '^❌ todas las tablas tienen RLS' || { echo "FALLA: $out"; exit 1; }
printf '%s\n' "$out" | grep -q '^❌ sin sesión no se puede leer ninguna tabla' || { echo "FALLA: $out"; exit 1; }
echo '  ok · una tabla sin RLS o legible sin sesión pone la vigilancia en rojo'
