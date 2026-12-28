#!/usr/bin/env bash
# Vigilancia del servidor (0.90.5): comprobaciones que solo leen y que, si alguna falla, ponen el
# trabajo de la CI en rojo (GitHub avisa por correo). En la salida solo salen los nombres de las
# comprobaciones: el repositorio es público y no se publican cifras ni datos.
#
# Uso:  DATABASE_URL=<servidor> supabase/vigilar.sh
# Opcional: LIMITE_MB (espacio del plan; 500 en el gratuito, 8192 en Pro) y UMBRAL_SESIONES
# (sesiones nuevas en 24 h a partir de las que avisa; 500).
set -euo pipefail
url="${DATABASE_URL:?Define DATABASE_URL}"
limit_mb="${LIMITE_MB:-500}"
sessions="${UMBRAL_SESIONES:-500}"
case "$limit_mb$sessions" in *[!0-9]*) echo "LIMITE_MB y UMBRAL_SESIONES son números"; exit 2 ;; esac

rest="${url#*://}"
userinfo="${rest%@*}"
if [ "$userinfo" != "$rest" ] && [ "${userinfo#*:}" != "$userinfo" ]; then
  password="${userinfo#*:}"
  [ "${GITHUB_ACTIONS:-}" = "true" ] && [ -n "$password" ] && echo "::add-mask::$password"
fi
case "$url" in
  *localhost* | *127.0.0.1* | *sslmode=*) ;;
  *\?*) url="$url&sslmode=require" ;;
  *) url="$url?sslmode=require" ;;
esac
export PGCONNECT_TIMEOUT=20

if ! psql "$url" -X -At -c "select 1" >/dev/null 2>&1; then
  echo "❌ el servidor responde"
  [ "${GITHUB_ACTIONS:-}" = "true" ] && echo "::error::Vigilancia: el servidor no responde"
  exit 1
fi

# Sesiones nuevas solo si auth.users tiene created_at (en Supabase sí; en las pruebas no).
has_created="$(psql "$url" -X -At -c "select exists (select 1 from information_schema.columns
  where table_schema = 'auth' and table_name = 'users' and column_name = 'created_at')")"
if [ "$has_created" = "t" ]; then
  sessions_sql="(select count(*) < $sessions from auth.users where created_at > now() - interval '1 day')"
else
  sessions_sql="true"
fi

old="to_char((now() - interval '120 days') at time zone 'utc', 'YYYY-MM-DD\"T\"HH24:MI:SS.MS\"Z\"')"
result="$(psql "$url" -X -q -At -F '|' -v ON_ERROR_STOP=1 <<SQL
begin read only;
with own(oid) as (
  select p.oid from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
),
tabs(oid, name) as (
  select c.oid, c.relname::text from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
    and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e')
),
checks(name, ok) as (values
  ('el servidor tiene todas sus migraciones',
    public.schema_status() -> 'missing' = '[]'::jsonb),
  ('todas las tablas tienen RLS',
    not exists (select 1 from tabs t join pg_class c on c.oid = t.oid where not c.relrowsecurity)),
  ('sin sesión no se puede ejecutar ninguna función',
    not exists (select 1 from own where has_function_privilege('anon', own.oid, 'execute'))),
  ('sin sesión no se puede leer ninguna tabla',
    not exists (select 1 from tabs where has_table_privilege('anon', tabs.oid, 'select'))),
  ('las tablas de los hogares solo se leen por la sincronización',
    not exists (select 1 from unnest(public.synced_tables()) s(t)
                where has_table_privilege('authenticated', 'public.' || s.t, 'select'))),
  ('la base ocupa menos del 80 % del plan',
    pg_database_size(current_database()) < $limit_mb::bigint * 1024 * 1024 * 8 / 10),
  ('ningún hogar está cerca de sus máximos',
    not exists (select 1 from public.completions group by household_id having count(*) > 160000)
    and not exists (select 1 from public.tasks where deleted_at is null
                    group by household_id having count(*) > 2400)),
  ('se borra lo caducado (plazos de conservación)',
    not exists (select 1 from public.households where deleted_at < $old)
    and not exists (select 1 from public.tasks where deleted_at < $old)),
  ('sesiones nuevas en 24 h por debajo del umbral', $sessions_sql)
)
select case when ok then '✅' else '❌' end, name from checks order by ok, name;
rollback;
SQL
)"
printf '%s\n' "$result" | sed 's/|/ /'
if printf '%s\n' "$result" | grep -q '^❌'; then
  if [ "${GITHUB_ACTIONS:-}" = "true" ]; then
    printf '%s\n' "$result" | sed -n 's/^❌|\(.*\)$/::error::Vigilancia: \1/p'
  fi
  exit 1
fi
