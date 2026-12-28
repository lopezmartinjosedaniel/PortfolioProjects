#!/usr/bin/env bash
# Rendimiento del servidor con un hogar en los límites (requisitos no funcionales, 0.90.4).
# Uso: DATABASE_URL=postgres://usuario@host:puerto/postgres supabase/tests/rendimiento.test.sh
# Los límites dejan margen sobre lo medido (en un portátil: página de 2000 filas < 0,2 s; nada
# nuevo < 5 ms; subir 200 filas < 0,2 s) para que no fallen por una máquina de CI lenta.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
url="${DATABASE_URL:?Define DATABASE_URL}"
db="hogarin_perf_$$"
psql "$url" -q -v ON_ERROR_STOP=1 -c "create database $db"
trap 'psql "$url" -q -c "drop database if exists $db with (force)"' EXIT
testurl="${url%/*}/$db"
psql "$testurl" -q -v ON_ERROR_STOP=1 -f "$here/stub.sql" 2>/dev/null
for f in "$here"/../migrations/*.sql; do
  psql "$testurl" -q -v ON_ERROR_STOP=1 -f "$f" >/dev/null 2>&1
done
psql "$testurl" -q -v ON_ERROR_STOP=1 -f "$here/rendimiento_datos.sql" >/dev/null
psql "$testurl" -q -v ON_ERROR_STOP=1 <<'SQL' 2>&1 | sed -n 's/.*NOTICE:  /  /p'
-- Lo sembrado es de hace tiempo (si no, todo sería «cambiado hace un momento»).
do $$ declare t text; begin
  foreach t in array public.synced_tables() loop
    execute format('alter table public.%I disable trigger user', t);
    execute format('update public.%I set server_updated_at = now() - interval ''30 days''', t);
    execute format('alter table public.%I enable trigger user', t);
  end loop;
end $$;
analyze;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000101', false);
set role authenticated;
do $$
declare
  t0 timestamptz; ms numeric; r jsonb; page jsonb := null; n int := 0; pages int := 0;
  worst numeric := 0; mb numeric := 0; rows text;
begin
  loop
    t0 := clock_timestamp();
    r := public.sync_pull_page('hp', null, page, 2000);
    ms := extract(epoch from clock_timestamp() - t0) * 1000;
    worst := greatest(worst, ms); mb := greatest(mb, octet_length(r::text) / 1048576.0);
    n := n + jsonb_array_length(r -> 'rows'); pages := pages + 1;
    page := nullif(r -> 'next', 'null'::jsonb);
    exit when page is null;
  end loop;
  raise notice 'bajar el hogar entero: % filas en % páginas; la más lenta % ms, la más grande % MB',
    n, pages, round(worst), round(mb, 1);
  if n < 200000 then raise exception 'FALLA: faltan filas al bajar por páginas (%)', n; end if;
  if worst > 2000 then raise exception 'FALLA: una página tarda más de 2 s (% ms)', round(worst); end if;
  if mb > 8 then raise exception 'FALLA: una página pesa más de 8 MB'; end if;

  t0 := clock_timestamp();
  r := public.sync_pull_page('hp', now(), null, 2000);
  ms := extract(epoch from clock_timestamp() - t0) * 1000;
  raise notice 'sincronizar sin cambios: % ms', round(ms, 1);
  if ms > 200 then raise exception 'FALLA: sincronizar sin cambios tarda % ms', round(ms); end if;

  select jsonb_agg(jsonb_build_object('table', 'completions', 'row', jsonb_build_object('id', 'np' || g,
    'household_id', 'hp', 'task_id', 'tp' || g, 'done_on', '2026-12-28', 'completed_at', '2026-12-28T10:00:00.000Z',
    'minutes', 10, 'timed', 0, 'is_joint', 0, 'created_at', '2026-12-28T10:00:00.000Z',
    'updated_at', '2026-12-28T10:00:00.000Z')))::text into rows from generate_series(1, 200) g;
  t0 := clock_timestamp();
  perform public.sync_push(rows::jsonb);
  ms := extract(epoch from clock_timestamp() - t0) * 1000;
  raise notice 'subir 200 registros (con el máximo por hogar): % ms', round(ms);
  if ms > 3000 then raise exception 'FALLA: subir 200 registros tarda % ms', round(ms); end if;

  t0 := clock_timestamp();
  r := public.sync_pull_page('hp', now() - interval '1 minute', null, 2000);
  ms := extract(epoch from clock_timestamp() - t0) * 1000;
  raise notice 'bajar esos 200 cambios: % ms, % filas', round(ms), jsonb_array_length(r -> 'rows');
  if jsonb_array_length(r -> 'rows') < 200 then raise exception 'FALLA: no bajan los cambios nuevos'; end if;
  if ms > 1000 then raise exception 'FALLA: bajar 200 cambios tarda % ms', round(ms); end if;
end $$;
SQL
echo '  ok · rendimiento del servidor con un hogar en los límites'
