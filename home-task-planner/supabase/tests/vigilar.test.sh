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

# 0.105 (MO4): picos de errores, sugerencias sin correo y funciones que no responden.
psql "$v" -q -c "alter table public.tasks enable row level security; revoke select on public.rooms from anon"
psql "$v" -q -c "insert into public.usage_events (install_id, session_id, name, detail)
  select gen_random_uuid(), gen_random_uuid(), 'error', 'Error al sincronizar' || chr(10) || 'x'
  from generate_series(1, 60)"
if out="$(DATABASE_URL="$v" "$here/../vigilar.sh")"; then echo "FALLA: no ha visto el pico de errores"; exit 1; fi
printf '%s\n' "$out" | grep -q '^❌ sin pico de errores de la app en 24 h' || { echo "FALLA: $out"; exit 1; }
printf '%s\n' "$out" | grep -q '^❌ sin pico de errores al sincronizar en 24 h' || { echo "FALLA: $out"; exit 1; }
echo '  ok · un pico de errores de la app o al sincronizar pone la vigilancia en rojo'
psql "$v" -q -c "delete from public.usage_events"
psql "$v" -q -c "set session_replication_role = replica;
  insert into public.feedback (client_id, household_id, member_id, user_id, kind, body, created_at, emailed_at)
  values ('a', 'h', 'm', gen_random_uuid(), 'idea', 'x', now() - interval '3 days', now() - interval '3 days'),
         ('b', 'h', 'm', gen_random_uuid(), 'idea', 'x', now() - interval '2 hours', null)"
if out="$(DATABASE_URL="$v" "$here/../vigilar.sh")"; then echo "FALLA: no ha visto la sugerencia sin correo"; exit 1; fi
printf '%s\n' "$out" | grep -q '^❌ las sugerencias salen por correo' || { echo "FALLA: $out"; exit 1; }
echo '  ok · una sugerencia que no sale por correo pone la vigilancia en rojo'
psql "$v" -q -c "delete from public.feedback"
port=$((20000 + $$ % 20000))
python3 -c "
import http.server, sys
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        self.send_response(401 if self.path.endswith('/avisar') else 404); self.end_headers()
    def log_message(self, *a): pass
http.server.HTTPServer(('127.0.0.1', int(sys.argv[1])), H).serve_forever()" "$port" &
srv=$!
trap 'kill $srv 2>/dev/null; psql "$url" -q -c "drop database if exists $db with (force)" >/dev/null 2>&1' EXIT
sleep 1
if out="$(DATABASE_URL="$v" SUPABASE_URL="http://127.0.0.1:$port" "$here/../vigilar.sh")"; then
  echo "FALLA: no ha visto la función sin desplegar"; exit 1
fi
printf '%s\n' "$out" | grep -q '^✅ la función avisar está desplegada y responde' || { echo "FALLA: $out"; exit 1; }
printf '%s\n' "$out" | grep -q '^❌ la función sugerencia está desplegada y responde' || { echo "FALLA: $out"; exit 1; }
echo '  ok · una función sin desplegar pone la vigilancia en rojo'
