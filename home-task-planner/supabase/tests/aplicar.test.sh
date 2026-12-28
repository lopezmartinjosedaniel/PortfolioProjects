#!/usr/bin/env bash
# Prueba supabase/aplicar.sh: base vacía, base a medias y base al día.
# Uso: DATABASE_URL=postgres://usuario@host:puerto/postgres supabase/tests/aplicar.test.sh
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
url="${DATABASE_URL:?Define DATABASE_URL}"
db="hogarin_aplicar_$$"
psql "$url" -q -v ON_ERROR_STOP=1 -c "create database $db"
trap 'psql "$url" -q -c "drop database if exists $db with (force)"' EXIT
testurl="${url%/*}/$db"
psql "$testurl" -q -v ON_ERROR_STOP=1 -f "$here/stub.sql"
aplicar() { DATABASE_URL="$testurl" "$here/../aplicar.sh" "$@"; }
ok() { echo "  ok · $1"; }
falla() {
  echo "FALLA: $1"
  exit 1
}
files=("$here"/../migrations/*.sql)
total=${#files[@]}

# 1. Vacía: las aplica todas.
out="$(aplicar)"
echo "$out" | grep -q "Base de datos vacía" || falla "no detecta la base vacía"
[ "$(echo "$out" | grep -c '^Aplicando')" -eq "$total" ] || falla "no aplica todas en una base vacía"
ok "en una base vacía aplica las $total migraciones"

# 2. Al día: no hace nada.
aplicar | grep -q "está al día: no falta" || falla "vuelve a aplicar con el servidor al día"
ok "con el servidor al día no hace nada"

# 3. A medias: deshace las dos últimas migraciones (columnas) y solo aplica esas.
psql "$testurl" -q -v ON_ERROR_STOP=1 -c "
  alter table public.completions drop column cost_cents, drop column paid_by;
  alter table public.tasks drop column after_task_id, drop column after_days;"
out="$(aplicar --comprobar)"
echo "$out" | grep -q "20261219000000_encadenadas.sql" || falla "--comprobar no lista lo que falta"
echo "$out" | grep -q "^Aplicando" && falla "--comprobar aplica"
out="$(aplicar)"
echo "$out" | grep -q "^Aplicando 20261219000000_encadenadas.sql" || falla "no aplica la que falta"
echo "$out" | grep -q "^Aplicando 20261207000000_hogarin.sql" && falla "aplica las que no faltan"
aplicar | grep -q "está al día: no falta" || falla "no queda al día"
ok "a medias aplica solo las que faltan, en orden"

# 0. Cadenas mal puestas: se paran sin escribir la contraseña.
out="$(env -u GITHUB_ACTIONS DATABASE_URL='postgresql://postgres.x:[secreto123]@localhost:1/postgres' "$here/../aplicar.sh" 2>&1)" &&
  falla "acepta una cadena con corchetes"
echo "$out" | grep -q "corchetes" || falla "no avisa de los corchetes"
echo "$out" | grep -q "secreto123" && falla "escribe la contraseña"
out="$(env -u GITHUB_ACTIONS DATABASE_URL='postgresql://postgres:secreto123@localhost:1/postgres' "$here/../aplicar.sh" 2>&1)" &&
  falla "sigue sin conexión"
echo "$out" | grep -q "no se puede conectar" || falla "no dice que no conecta"
echo "$out" | grep -q "secreto123" && falla "escribe la contraseña al no conectar"
out="$(GITHUB_ACTIONS=true DATABASE_URL='postgresql://postgres:secreto123@localhost:1/postgres' "$here/../aplicar.sh" 2>&1)" || true
echo "$out" | grep -qx "::add-mask::secreto123" || falla "no oculta la contraseña en GitHub Actions"
ok "una cadena mal puesta o sin conexión no muestra la contraseña"

# 3b. Migración nueva: el servidor no la conoce (su schema_status() es el anterior), así que no
# la echa en falta; se aplica porque está en el repositorio.
psql "$testurl" -q -v ON_ERROR_STOP=1 -c "alter table public.tasks drop column recurrence"
psql "$testurl" -q -v ON_ERROR_STOP=1 -f "$here/../migrations/20261220000000_gastos.sql" 2>/dev/null
out="$(aplicar)"
echo "$out" | grep -q "^Aplicando 20261221000000_dias_concretos.sql" ||
  falla "no aplica una migración nueva que el servidor aún no conoce"
echo "$out" | grep -q "^Aplicando 20261220000000_gastos.sql" && falla "vuelve a aplicar una que el servidor ya tiene"
aplicar | grep -q "está al día: no falta" || falla "no queda al día tras la nueva"
ok "aplica las migraciones nuevas que el servidor aún no conoce"

# 4. Si el servidor pide un archivo que no está, o una migración falla, termina con error.
fake() {
  psql "$testurl" -q -v ON_ERROR_STOP=1 -c "create or replace function public.schema_status()
    returns jsonb language sql as \$\$ select jsonb_build_object('missing', jsonb_build_array('$1')) \$\$"
}
fake 29990101000000_futura.sql
out="$(aplicar 2>&1)" && falla "sigue sin el archivo que pide el servidor"
echo "$out" | grep -q "no está en migrations" || falla "no dice qué archivo falta"
ok "si el servidor pide un archivo que no está, se para"
# Volver a ejecutar la primera migración falla (las tablas ya existen).
fake 20261207000000_hogarin.sql
aplicar >/dev/null 2>&1 && falla "una migración que falla no para el script"
ok "si una migración falla, se para con error"
