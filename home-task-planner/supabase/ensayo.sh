#!/usr/bin/env bash
# Ensayo de las migraciones pendientes sobre una copia de los datos del servidor, antes de
# aplicarlas de verdad (0.90.5; hace de entorno de pruebas sin otro proyecto de Supabase).
#
# Crea en un Postgres local una base con las migraciones que el servidor ya tiene, le pone los
# datos del servidor (los mismos que copia.sh) y aplica ahí las que faltan. Si alguna falla o se
# pierden hogares, personas, tareas o registros, sale con error y el servidor no se toca.
#
# Uso:  DATABASE_URL=<servidor> LOCAL_URL=<postgres local> supabase/ensayo.sh
#
# El repositorio es público: en la salida no salen ni la cadena ni datos, solo si ha ido bien.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
migdir="${MIGRATIONS_DIR:-$here/migrations}"
src="${DATABASE_URL:?Define DATABASE_URL}"
localurl="${LOCAL_URL:?Define LOCAL_URL}"

rest="${src#*://}"
userinfo="${rest%@*}"
if [ "$userinfo" != "$rest" ] && [ "${userinfo#*:}" != "$userinfo" ]; then
  password="${userinfo#*:}"
  [ "${GITHUB_ACTIONS:-}" = "true" ] && [ -n "$password" ] && echo "::add-mask::$password"
fi
case "$src" in
  *localhost* | *127.0.0.1* | *sslmode=*) ;;
  *\?*) src="$src&sslmode=require" ;;
  *) src="$src?sslmode=require" ;;
esac
export PGCONNECT_TIMEOUT=20

check="$(DATABASE_URL="$src" MIGRATIONS_DIR="$migdir" "$here/aplicar.sh" --comprobar)"
pending="$(printf '%s\n' "$check" | sed -n 's/^  · //p')"
if [ -z "$pending" ]; then
  echo "Ensayo: no hay migraciones pendientes."
  exit 0
fi
if printf '%s\n' "$check" | grep -q "Base de datos vacía"; then
  echo "Ensayo: el servidor está vacío, no hay datos con los que ensayar."
  exit 0
fi

db="hogarin_ensayo_$$"
tmp="$(mktemp)"
chmod 600 "$tmp"
trap 'rm -f "$tmp"; psql "$localurl" -X -q -c "drop database if exists $db with (force)" >/dev/null 2>&1 || true' EXIT
psql "$localurl" -X -q -v ON_ERROR_STOP=1 -c "create database $db"
eurl="${localurl%/*}/$db"
q() { psql "$eurl" -X -At -v ON_ERROR_STOP=1 -c "$1"; }

psql "$eurl" -X -q -v ON_ERROR_STOP=1 -f "$here/tests/stub.sql" >/dev/null 2>&1
for f in $(cd "$migdir" && ls *.sql | sort); do
  printf '%s\n' "$pending" | grep -qxF "$f" && continue
  PGOPTIONS=--client-min-messages=error psql "$eurl" -X -q -v ON_ERROR_STOP=1 -f "$migdir/$f" >/dev/null
done

# Los mismos datos que la copia del servidor (copia.sh), sin lo efímero ni lo atado a sesiones.
args=()
for t in usage_events usage_quota app_operators push_log push_tokens recovery_attempts household_creations; do
  args+=(--exclude-table-data="public.$t")
done
if ! pg_dump "$src" --data-only --schema=public --format=plain --no-owner --no-privileges "${args[@]}" 2>/dev/null \
  | grep -v '^SET transaction_timeout' >"$tmp"; then
  echo "FALLA: no se han podido leer los datos del servidor para el ensayo."
  exit 1
fi
if ! PGOPTIONS=--client-min-messages=error psql "$eurl" -X -q -v ON_ERROR_STOP=1 --single-transaction -f "$tmp" >/dev/null 2>&1; then
  echo "FALLA: los datos del servidor no entran en una base con sus mismas migraciones."
  exit 1
fi
rm -f "$tmp"

counts="select (select count(*) from public.households) || ' ' || (select count(*) from public.members)
  || ' ' || (select count(*) from public.tasks) || ' ' || (select count(*) from public.completions)"
before="$(q "$counts")"
if ! out="$(DATABASE_URL="$eurl" MIGRATIONS_DIR="$migdir" "$here/aplicar.sh" 2>&1)"; then
  printf '%s\n' "$out" | grep -E "^(Aplicando|FALLA|psql:)" | sed 's#^psql:[^:]*:#psql:#'
  echo "FALLA: las migraciones pendientes no se aplican sobre una copia de los datos del servidor."
  exit 1
fi
after="$(q "$counts")"
read -r h1 m1 t1 c1 <<<"$before"
read -r h2 m2 t2 c2 <<<"$after"
if [ "$h2" -lt "$h1" ] || [ "$m2" -lt "$m1" ] || [ "$t2" -lt "$t1" ] || [ "$c2" -lt "$c1" ]; then
  echo "FALLA: tras las migraciones faltan hogares, personas, tareas o registros."
  exit 1
fi
echo "Ensayo hecho: $(printf '%s\n' "$pending" | wc -l | tr -d ' ') migración(es) pendiente(s) se aplican bien sobre los datos del servidor."
