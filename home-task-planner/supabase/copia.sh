#!/usr/bin/env bash
# Copia de seguridad cifrada de los datos de los hogares, y su restauración.
#
#   DATABASE_URL=… COPIA_CLAVE=… supabase/copia.sh hacer copia.enc
#   DATABASE_URL=… COPIA_CLAVE=… supabase/copia.sh restaurar copia.enc
#
# Copia solo los datos del esquema public (no el esquema, que sale de migrations/), y sin lo
# efímero o atado a las sesiones de Supabase Auth: contadores de límites, registros de envíos,
# tokens push, datos de uso y operadores. Las sesiones anónimas no se copian: tras restaurar en
# un proyecto nuevo, cada móvil vuelve a entrar solo con la copia de su código de recuperación
# (member_recovery sí se copia) o con «Recuperar mi hogar».
#
# Restaurar: en una base con las migraciones ya aplicadas (supabase/aplicar.sh) y vacía de datos.
# Cifrado: AES-256 con PBKDF2 (600 000 vueltas) y la clave de COPIA_CLAVE. La clave y la cadena de
# conexión nunca se escriben en la salida.
set -euo pipefail
url="${DATABASE_URL:?Define DATABASE_URL}"
key="${COPIA_CLAVE:?Define COPIA_CLAVE}"
action="${1:-}"
file="${2:-}"
[ -n "$file" ] || { echo "Uso: copia.sh hacer|restaurar <archivo>"; exit 2; }
export COPIA_CLAVE="$key"

EXCLUDE=(usage_events usage_quota app_operators push_log push_tokens recovery_attempts household_creations)

case "$action" in
  hacer)
    args=()
    for t in "${EXCLUDE[@]}"; do args+=(--exclude-table-data="public.$t"); done
    pg_dump "$url" --data-only --schema=public --format=custom --no-owner --no-privileges "${args[@]}" \
      | openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -pass env:COPIA_CLAVE -out "$file"
    echo "Copia hecha: $(du -h "$file" | cut -f1)"
    ;;
  restaurar)
    tmp="$(mktemp)"
    trap 'rm -f "$tmp"' EXIT
    openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass env:COPIA_CLAVE -in "$file" -out "$tmp"
    # Una sola transacción: si algo falla, la base se queda como estaba.
    pg_restore --dbname="$url" --data-only --no-owner --no-privileges --single-transaction \
      --exit-on-error "$tmp"
    echo "Copia restaurada"
    ;;
  *)
    echo "Uso: copia.sh hacer|restaurar <archivo>"
    exit 2
    ;;
esac
