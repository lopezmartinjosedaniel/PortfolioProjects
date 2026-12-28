# Copia del servidor y cómo restaurarlo

Revisión de huecos T1. Cada móvil ya tiene su propia copia cifrada (Ajustes › Copia de seguridad),
así que un hogar se puede recuperar aunque el servidor se pierda. Esto añade una copia central
para no depender de que cada hogar la tenga.

## Qué hay

- `supabase/copia.sh hacer <archivo>`: copia **solo los datos** del esquema `public`, cifrada
  (AES-256, PBKDF2 de 600 000 vueltas) con la clave de `COPIA_CLAVE`. No copia el esquema (sale de
  `migrations/`) ni lo efímero o atado a las sesiones: datos de uso, contadores, registros de
  envíos, tokens push y operadores. Sí copia `member_recovery`, que permite volver a entrar.
- `supabase/copia.sh restaurar <archivo>`: la carga en una base con las migraciones aplicadas, en
  una sola transacción (si falla, no deja nada a medias).
- `supabase/tests/copia.test.sh`: simulacro en cada compilación con datos de prueba. Comprueba que
  la copia va cifrada, que con otra clave no se restaura, que vuelve todo y que después se sigue
  sincronizando.

## Restaurar tras perder el proyecto de Supabase

1. Crea un proyecto nuevo (región UE) y copia su cadena «Session pooler».
2. Aplica el esquema: `DATABASE_URL='…' supabase/aplicar.sh`.
3. Carga la copia: `DATABASE_URL='…' COPIA_CLAVE='…' supabase/copia.sh restaurar copia.enc`.
4. Cambia la URL y la clave pública de Supabase en la app (secretos de la CI) y publica un APK.
5. Cada móvil vuelve a entrar solo con la copia de su código de recuperación (0.18); si no puede,
   Hoy enseña «Recuperar mi hogar».

## Copia programada (opción A, decidida el 27-12-2026)

`.github/workflows/hogarin-copia.yml`: cada lunes a las 03:17 UTC (y a mano desde Actions) hace la
copia cifrada, la restaura en un Postgres limpio con las migraciones, compara los recuentos con el
servidor y la guarda 35 días como artefacto.

**Paso tuyo:** crea el secreto `HOGARIN_COPIA_CLAVE` (Settings › Secrets and variables › Actions)
con una frase larga y guárdala también fuera de GitHub: sin ella las copias no se abren. Mientras
no exista, la copia se cifra con `SUPABASE_DB_URL` y el trabajo lo avisa en amarillo.
