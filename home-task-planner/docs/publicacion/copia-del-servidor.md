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

## Pendiente de tu decisión: copia programada

Hacer la copia sola cada semana en GitHub Actions toca datos reales de los hogares en un
repositorio **público**. Opciones:

- **A (recomendada).** Trabajo semanal que hace la copia cifrada, la restaura en un Postgres limpio
  para comprobar que vale y la guarda 35 días como artefacto. Clave en un secreto nuevo
  `HOGARIN_COPIA_CLAVE` (paso manual). Los artefactos de un repositorio público solo los descarga
  quien tiene sesión en GitHub, pero van cifrados.
- **B.** Lo mismo, cifrando con `SUPABASE_DB_URL` (sin paso manual). Si cambias la contraseña de la
  base, las copias anteriores necesitan la cadena antigua.
- **C.** Sin copia programada: la haces a mano con `copia.sh` cuando quieras.

Si hay copia programada, la política de privacidad debe decir «copias del servidor cifradas,
35 días».
