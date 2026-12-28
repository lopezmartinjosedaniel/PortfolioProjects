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
# Otra carpeta de migraciones solo para las pruebas de ensayo.sh.
migdir="${MIGRATIONS_DIR:-$here/migrations}"
url="${DATABASE_URL:?Define DATABASE_URL}"
only_check=false
[ "${1:-}" = "--comprobar" ] && only_check=true

# La cadena lleva la contraseña: nunca se escribe en la salida (los logs de la CI son
# visibles). En GitHub Actions, además, se marca la contraseña para que salga como ***.
rest="${url#*://}"
userinfo="${rest%@*}"
if [ "$userinfo" != "$rest" ] && [ "${userinfo#*:}" != "$userinfo" ]; then
  password="${userinfo#*:}"
  [ "${GITHUB_ACTIONS:-}" = "true" ] && [ -n "$password" ] && echo "::add-mask::$password"
fi
case "$url" in
  *YOUR-PASSWORD* | *\[* | *\]*)
    echo "FALLA: la cadena de conexión aún lleva «[YOUR-PASSWORD]» o corchetes."
    echo "Pon tu contraseña en su lugar, sin los corchetes [ ]."
    exit 1
    ;;
esac

# Supabase exige SSL; en local (localhost) no hace falta.
case "$url" in
  *localhost* | *127.0.0.1* | *sslmode=*) ;;
  *\?*) url="$url&sslmode=require" ;;
  *) url="$url?sslmode=require" ;;
esac
export PGCONNECT_TIMEOUT=20

q() { psql "$url" -X -At -v ON_ERROR_STOP=1 -c "$1"; }

# Sin conexión no se sigue, y el error de psql no se muestra (puede citar la cadena).
if ! q "select 1" >/dev/null 2>&1; then
  echo "FALLA: no se puede conectar con la base de datos. Revisa que la cadena sea la del"
  echo "«Session pooler» (puerto 5432, usuario postgres.<proyecto>) y que la contraseña sea la"
  echo "actual. Si tiene caracteres como @ : / # ? %, cámbiala por una solo con letras y números."
  exit 1
fi

# Pendientes: las que el servidor da por no aplicadas y, además, los archivos del repositorio
# que su schema_status() aún no conoce (los nuevos: los trae la propia migración que falta).
missing_now() {
  local known
  known="$(q "select jsonb_array_elements_text(public.schema_status() -> 'known')")"
  {
    q "select jsonb_array_elements_text(public.schema_status() -> 'missing')"
    (cd "$migdir" && ls *.sql) | grep -vxF -f <(printf '%s\n' "$known") || true
  } | sort -u | sed '/^$/d'
}

if [ "$(q "select to_regprocedure('public.schema_status()') is not null")" = "t" ]; then
  missing="$(missing_now)"
elif [ "$(q "select to_regclass('public.households') is null")" = "t" ]; then
  echo "Base de datos vacía: se aplican todas las migraciones."
  missing="$(cd "$migdir" && ls *.sql | sort)"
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
  if [ ! -f "$migdir/$f" ]; then
    echo "FALLA: el servidor pide $f, que no está en migrations/."
    exit 1
  fi
done
$only_check && exit 0

# Volver a aplicar una migración antigua deja su versión de schema_status(), que no conoce
# las más nuevas: se repite hasta que no quede ninguna (todas se pueden volver a aplicar).
for _ in 1 2 3 4 5; do
  for f in $missing; do
    echo "Aplicando $f…"
    psql "$url" -X -q -v ON_ERROR_STOP=1 --single-transaction \
      -c "set local client_min_messages = warning" -f "$migdir/$f"
  done
  missing="$(missing_now)"
  [ -z "$missing" ] && break
done

if [ -n "$missing" ]; then
  echo "FALLA: después de aplicarlas, aún faltan:"
  echo "$missing" | sed 's/^/  · /'
  exit 1
fi
echo "Hecho: el servidor está al día."
