#!/usr/bin/env bash
# Simulacro de restauración: un hogar en una base, copia cifrada, restaurar en otra base nueva
# con las migraciones y comprobar que está todo y que se puede seguir usando.
# Uso: DATABASE_URL=postgres://usuario@host:puerto/postgres supabase/tests/copia.test.sh
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
url="${DATABASE_URL:?Define DATABASE_URL}"
export PGOPTIONS="--client-min-messages=error"
src="hogarin_copia_a_$$"
dst="hogarin_copia_b_$$"
work="$(mktemp -d)"
cleanup() {
  psql "$url" -q -c "drop database if exists $src with (force)" -c "drop database if exists $dst with (force)"
  rm -rf "$work"
}
trap cleanup EXIT
fresh() {
  psql "$url" -q -v ON_ERROR_STOP=1 -c "create database $1"
  psql "${url%/*}/$1" -q -v ON_ERROR_STOP=1 -f "$here/stub.sql"
  for f in "$here"/../migrations/*.sql; do psql "${url%/*}/$1" -q -v ON_ERROR_STOP=1 -f "$f"; done
}
fresh "$src"
fresh "$dst"
a="${url%/*}/$src"
b="${url%/*}/$dst"

psql "$a" -q -v ON_ERROR_STOP=1 -o /dev/null <<'SQL'
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
set role authenticated;
select public.register_household(
  '{"id":"h1","name":"Casa","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z","deleted_at":null}',
  '{"id":"m-ana","name":"Ana","color":"#2E7D5B","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z"}');
select public.sync_push('[
 {"table":"rooms","row":{"id":"r1","household_id":"h1","name":"Cocina","type":"cocina","sort_order":0,"created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z","deleted_at":null}},
 {"table":"tasks","row":{"id":"t1","household_id":"h1","room_id":"r1","title":"Fregar","frequency_days":1,"intensity":1,"mode":"rotating","fixed_member_id":null,"est_minutes":10,"start_date":"2026-12-01","postponed_until":null,"pinned_date":null,"assigned_member_id":"m-ana","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z","deleted_at":null}},
 {"table":"completions","row":{"id":"c1","household_id":"h1","task_id":"t1","done_on":"2026-12-01","completed_at":"2026-12-01T10:00:00.000Z","minutes":12,"timed":1,"is_joint":0,"created_at":"2026-12-01T10:00:00.000Z","updated_at":"2026-12-01T10:00:00.000Z"}},
 {"table":"completion_members","row":{"completion_id":"c1","member_id":"m-ana"}}
]');
reset role;
SQL

counts() {
  psql "$1" -At -v ON_ERROR_STOP=1 -c "
    select string_agg(t || '=' || n, ' ' order by t) from (
      select 'households' t, count(*) n from public.households union all
      select 'members', count(*) from public.members union all
      select 'rooms', count(*) from public.rooms union all
      select 'tasks', count(*) from public.tasks union all
      select 'completions', count(*) from public.completions union all
      select 'completion_members', count(*) from public.completion_members) x"
}
before="$(counts "$a")"

export COPIA_CLAVE="clave-de-prueba"
DATABASE_URL="$a" "$here/../copia.sh" hacer "$work/copia.enc" >/dev/null
if grep -q "Fregar" "$work/copia.enc"; then echo "FALLA: la copia no va cifrada"; exit 1; fi
echo '  ok · la copia va cifrada'
if COPIA_CLAVE=otra DATABASE_URL="$b" "$here/../copia.sh" restaurar "$work/copia.enc" >/dev/null 2>&1; then
  echo "FALLA: se restauró con otra clave"; exit 1
fi
echo '  ok · con otra clave no se restaura'
DATABASE_URL="$b" "$here/../copia.sh" restaurar "$work/copia.enc" >/dev/null
after="$(counts "$b")"
if [ "$before" != "$after" ]; then
  echo "FALLA: faltan datos tras restaurar"; echo "  antes:   $before"; echo "  después: $after"; exit 1
fi
echo "  ok · restaurado todo ($after)"

# Se sigue pudiendo usar: el esquema está al día y quien vuelve a entrar sube cambios.
missing="$(psql "$b" -At -c "select jsonb_array_length(coalesce(public.schema_status() -> 'missing', '[]'))")"
[ "$missing" = "0" ] || { echo "FALLA: schema_status() ve cambios sin aplicar"; exit 1; }
psql "$b" -q -v ON_ERROR_STOP=1 -o /dev/null <<'SQL'
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
set role authenticated;
select public.sync_push('[
 {"table":"tasks","row":{"id":"t2","household_id":"h1","room_id":"r1","title":"Barrer","frequency_days":2,"intensity":1,"mode":"rotating","fixed_member_id":null,"est_minutes":5,"start_date":"2026-12-02","postponed_until":null,"pinned_date":null,"assigned_member_id":"m-ana","created_at":"2026-12-02T00:00:00.000Z","updated_at":"2026-12-02T00:00:00.000Z","deleted_at":null}}
]');
reset role;
do $$ begin
  if (select count(*) from public.tasks) <> 2 then raise exception 'FALLA: no se sube tras restaurar'; end if;
end $$;
SQL
echo '  ok · tras restaurar se sigue sincronizando'
