#!/usr/bin/env bash
# Aplica en el servidor las migraciones que le faltan, en orden.
#
# Pregunta a schema_status() qué archivos de migrations/ no están aplicados y ejecuta solo
# esos, cada uno en una transacción: si uno falla no se queda a medias y no sigue con los demás.
# Sin schema_status() (base de datos vacía) aplica todos.
#
# Uso:  DATABASE_URL='postgresql://…' supabase/aplicar.sh           # aplica
#       DATABASE_URL='postgresql://…' supabase/aplicar.sh --comprobar  # solo dice qué falta
#
# En Supabase, la cadena es la del «Session pooler» (Connect › Connection string), con la
# contraseña de la base de datos. La CI la lee del secreto SUPABASE_DB_URL.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
url="${DATABASE_URL:?Define DATABASE_URL}"
only_check=false
[ "${1:-}" = "--comprobar" ] && only_check=true

# Supabase exige SSL; en local (localhost) no hace falta.
case "$url" in
  *localhost* | *127.0.0.1* | *sslmode=*) ;;
  *\?*) url="$url&sslmode=require" ;;
  *) url="$url?sslmode=require" ;;
esac
export PGCONNECT_TIMEOUT=20

q() { psql "$url" -X -At -v ON_ERROR_STOP=1 -c "$1"; }

missing_now() {
  q "select jsonb_array_elements_text(public.schema_status() -> 'missing')"
}

if [ "$(q "select to_regprocedure('public.schema_status()') is not null")" = "t" ]; then
  missing="$(missing_now)"
elif [ "$(q "select to_regclass('public.households') is null")" = "t" ]; then
  echo "Base de datos vacía: se aplican todas las migraciones."
  missing="$(cd "$here/migrations" && ls *.sql | sort)"
else
  echo "FALLA: el servidor tiene datos pero no schema_status() (anterior a la 0.8.1)."
  echo "Aplica a mano las migraciones desde 20261212000000_estado_servidor.sql."
  exit 1
fi

if [ -z "$missing" ]; then
  echo "El servidor está al día: no falta ninguna migración."
  exit 0
fi

echo "Faltan:"
echo "$missing" | sed 's/^/  · /'
for f in $missing; do
  if [ ! -f "$here/migrations/$f" ]; then
    echo "FALLA: el servidor pide $f, que no está en migrations/."
    exit 1
  fi
done
$only_check && exit 0

for f in $missing; do
  echo "Aplicando $f…"
  psql "$url" -X -q -v ON_ERROR_STOP=1 --single-transaction \
    -c "set local client_min_messages = warning" -f "$here/migrations/$f"
done

left="$(missing_now)"
if [ -n "$left" ]; then
  echo "FALLA: después de aplicarlas, schema_status() aún echa en falta:"
  echo "$left" | sed 's/^/  · /'
  exit 1
fi
echo "Hecho: el servidor está al día."
