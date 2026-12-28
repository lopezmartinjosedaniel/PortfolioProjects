#!/usr/bin/env bash
# Prueba de ensayo.sh (0.90.5): con una base que hace de servidor, al que le falta la última
# migración, el ensayo sale bien y el «servidor» no cambia; con una migración que falla, el
# ensayo sale con error y el «servidor» tampoco cambia.
# Uso: DATABASE_URL=postgres://usuario@host:puerto/postgres supabase/tests/ensayo.test.sh
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
url="${DATABASE_URL:?Define DATABASE_URL}"
db="hogarin_srv_$$"
mig="$(mktemp -d)"
trap 'rm -rf "$mig"; psql "$url" -q -c "drop database if exists $db with (force)" >/dev/null 2>&1' EXIT
psql "$url" -q -v ON_ERROR_STOP=1 -c "create database $db"
srv="${url%/*}/$db"
psql "$srv" -q -v ON_ERROR_STOP=1 -f "$here/stub.sql" >/dev/null 2>&1
last="$(cd "$here/../migrations" && ls *.sql | sort | tail -1)"
for f in "$here"/../migrations/*.sql; do
  [ "$(basename "$f")" = "$last" ] && continue
  PGOPTIONS=--client-min-messages=error psql "$srv" -q -v ON_ERROR_STOP=1 -f "$f" >/dev/null
done
psql "$srv" -q -v ON_ERROR_STOP=1 >/dev/null <<'SQL'
insert into households (id, name, created_at, updated_at) values ('h-e', 'Casa', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');
insert into members (id, household_id, name, color, created_at, updated_at) values ('m-e', 'h-e', 'Ana', '#3B5BA9', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');
insert into rooms (id, household_id, name, type, sort_order, created_at, updated_at) values ('r-e', 'h-e', 'Cocina', 'cocina', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');
insert into tasks (id, household_id, room_id, title, frequency_days, intensity, mode, est_minutes, start_date, created_at, updated_at) values ('t-e', 'h-e', 'r-e', 'Fregar', 1, 1, 'rotating', 10, '2026-01-01', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');
SQL
missing() { psql "$srv" -At -c "select public.schema_status() -> 'missing'"; }
# schema_status() de la penúltima no conoce la última: se mira si su función existe.
before="$(psql "$srv" -At -c "select md5(string_agg(proname, ',' order by proname)) from pg_proc where pronamespace = 'public'::regnamespace")"

out="$(DATABASE_URL="$srv" LOCAL_URL="$url" "$here/../ensayo.sh")"
printf '%s\n' "$out" | grep -q "^Ensayo hecho: 1 " || { echo "FALLA: $out"; exit 1; }
after="$(psql "$srv" -At -c "select md5(string_agg(proname, ',' order by proname)) from pg_proc where pronamespace = 'public'::regnamespace")"
[ "$before" = "$after" ] || { echo "FALLA: el ensayo ha cambiado el servidor"; exit 1; }
echo '  ok · el ensayo aplica la migración pendiente en una copia y no toca el servidor'

cp "$here"/../migrations/*.sql "$mig/"
printf 'select 1 / 0;\n' >"$mig/29990101000000_rota.sql"
if out="$(DATABASE_URL="$srv" LOCAL_URL="$url" MIGRATIONS_DIR="$mig" "$here/../ensayo.sh" 2>&1)"; then
  echo "FALLA: el ensayo no ha visto la migración rota"; exit 1
fi
printf '%s\n' "$out" | grep -q "FALLA: las migraciones pendientes no se aplican" || { echo "FALLA: $out"; exit 1; }
after="$(psql "$srv" -At -c "select md5(string_agg(proname, ',' order by proname)) from pg_proc where pronamespace = 'public'::regnamespace")"
[ "$before" = "$after" ] || { echo "FALLA: el ensayo fallido ha cambiado el servidor"; exit 1; }
echo '  ok · una migración que falla se ve en el ensayo y el servidor no cambia'
