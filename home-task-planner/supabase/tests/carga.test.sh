#!/usr/bin/env bash
# Carga concurrente (0.90.5): 1000 hogares de 3 personas (3000 sesiones) sincronizando a la vez,
# con pgbench. Nueve de cada diez sincronizaciones solo bajan; una sube un registro. Mide cuántas
# aguanta por segundo y cuánto tarda el 95 % de cada una, sin errores. Un móvil sincroniza cada
# 5 minutos con la app abierta: 100 por segundo son unos 30.000 móviles abiertos a la vez.
# Uso: DATABASE_URL=postgres://usuario@host:puerto/postgres supabase/tests/carga.test.sh
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
url="${DATABASE_URL:?Define DATABASE_URL}"
clients="${CLIENTES:-32}"
seconds="${SEGUNDOS:-30}"
db="hogarin_carga_$$"
work="$(mktemp -d)"
trap 'rm -rf "$work"; psql "$url" -q -c "drop database if exists $db with (force)" >/dev/null 2>&1' EXIT
psql "$url" -q -v ON_ERROR_STOP=1 -c "create database $db"
c="${url%/*}/$db"
psql "$c" -q -v ON_ERROR_STOP=1 -f "$here/stub.sql" >/dev/null 2>&1
for f in "$here"/../migrations/*.sql; do
  PGOPTIONS=--client-min-messages=error psql "$c" -q -v ON_ERROR_STOP=1 -f "$f" >/dev/null
done
psql "$c" -q -v ON_ERROR_STOP=1 >/dev/null <<'SQL'
-- Ni avisos ni límites de uso por la siembra: se cargan los datos directamente.
insert into auth.users (id)
  select ('00000000-0000-0000-0000-' || lpad(g::text, 12, '0'))::uuid from generate_series(1, 3000) g;
insert into households (id, name, created_at, updated_at)
  select 'lh' || h, 'Casa ' || h, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z' from generate_series(0, 999) h;
insert into members (id, household_id, name, color, user_id, created_at, updated_at)
  select 'lm' || g, 'lh' || ((g - 1) / 3), 'P' || g, '#3B5BA9',
    ('00000000-0000-0000-0000-' || lpad(g::text, 12, '0'))::uuid,
    '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z' from generate_series(1, 3000) g;
insert into rooms (id, household_id, name, type, sort_order, created_at, updated_at)
  select 'lr' || h, 'lh' || h, 'Cocina', 'cocina', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'
  from generate_series(0, 999) h;
insert into tasks (id, household_id, room_id, title, frequency_days, intensity, mode, est_minutes, start_date, created_at, updated_at)
  select 'lt' || h || '-' || k, 'lh' || h, 'lr' || h, 'Tarea ' || k, 1 + k % 14, 1 + k % 3, 'rotating', 10,
    '2026-01-01', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'
  from generate_series(0, 999) h, generate_series(1, 30) k;
insert into completions (id, household_id, task_id, done_on, completed_at, minutes, timed, is_joint, created_at, updated_at)
  select 'lc' || h || '-' || n, 'lh' || h, 'lt' || h || '-' || (1 + n % 30),
    to_char(date '2026-01-01' + (n % 300), 'YYYY-MM-DD'), '2026-01-01T10:00:00.000Z', 10, 0, 0,
    '2026-01-01T10:00:00.000Z', '2026-01-01T10:00:00.000Z'
  from generate_series(0, 999) h, generate_series(1, 300) n;
SQL
# Lo sembrado es de hace tiempo: las bajadas incrementales solo traen lo nuevo.
psql "$c" -q -v ON_ERROR_STOP=1 >/dev/null <<'SQL'
do $$ declare t text; begin
  foreach t in array public.synced_tables() loop
    execute format('alter table public.%I disable trigger user', t);
    execute format('update public.%I set server_updated_at = now() - interval ''30 days''', t);
    execute format('alter table public.%I enable trigger user', t);
  end loop;
end $$;
vacuum analyze;
SQL

who='\set u random(1, 3000)
\set h (:u - 1) / 3
select set_config('"'"'request.jwt.claim.sub'"'"', '"'"'00000000-0000-0000-0000-'"'"' || lpad(:u::text, 12, '"'"'0'"'"'), false);
set role authenticated;'
printf '%s\n%s\n%s\n' "$who" \
  "select public.sync_pull_page('lh' || :h, now() - interval '5 minutes', null, 2000);" \
  'reset role;' >"$work/bajar.sql"
printf '%s\n%s\n%s\n%s\n' "$who" '\set k random(1, 30)' '\set r random(1, 2000000000)' \
  "select public.sync_push(jsonb_build_array(jsonb_build_object('table', 'completions', 'row', jsonb_build_object(
    'id', 'lx-' || :u || '-' || :r, 'household_id', 'lh' || :h, 'task_id', 'lt' || :h || '-' || :k,
    'done_on', '2026-12-28', 'completed_at', '2026-12-28T10:00:00.000Z', 'minutes', 10, 'timed', 0,
    'is_joint', 0, 'created_at', '2026-12-28T10:00:00.000Z', 'updated_at', '2026-12-28T10:00:00.000Z'))));" >"$work/subir.sql"
echo 'reset role;' >>"$work/subir.sql"

cd "$work"
out="$(pgbench "$c" -n -c "$clients" -j 4 -T "$seconds" -f bajar.sql@9 -f subir.sql@1 --log --log-prefix=l 2>&1)" || {
  printf '%s\n' "$out" | tail -20; echo "FALLA: pgbench ha fallado"; exit 1; }
tps="$(printf '%s\n' "$out" | sed -n 's/^tps = \([0-9.]*\).*/\1/p' | head -1)"
failed="$(printf '%s\n' "$out" | sed -n 's/^number of failed transactions: \([0-9]*\).*/\1/p')"
p95() { awk -v s="$1" '$4 == s { print $3 / 1000 }' l.* | sort -n | awk '{ a[NR] = $1 } END { i = int(NR * 0.95); if (i < 1) i = 1; if (NR) print a[i]; else print 0 }'; }
pull="$(p95 0)"
push="$(p95 1)"
pulled="$(psql "$c" -At -c "select count(*) from public.completions where id like 'lx-%'")"
printf '  %s conexiones a la vez durante %s s: %.0f sincronizaciones por segundo; errores: %s\n' "$clients" "$seconds" "$tps" "${failed:-0}"
printf '  95 %% de las bajadas en < %.0f ms; 95 %% de las subidas en < %.0f ms; registros subidos: %s\n' "$pull" "$push" "$pulled"
[ "${failed:-0}" = "0" ] || { echo "FALLA: hay sincronizaciones con error"; exit 1; }
awk -v t="$tps" 'BEGIN { exit !(t >= 100) }' || { echo "FALLA: menos de 100 sincronizaciones por segundo"; exit 1; }
awk -v p="$pull" 'BEGIN { exit !(p < 500) }' || { echo "FALLA: las bajadas tardan demasiado"; exit 1; }
awk -v p="$push" 'BEGIN { exit !(p < 1000) }' || { echo "FALLA: las subidas tardan demasiado"; exit 1; }
[ "$pulled" -gt 0 ] || { echo "FALLA: no se ha subido nada"; exit 1; }
echo '  ok · carga concurrente de 1000 hogares'
