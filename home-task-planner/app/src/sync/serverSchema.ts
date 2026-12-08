/**
 * Migraciones del servidor que necesita esta versión de la app (pendientes D6), en orden.
 * Al añadir un archivo a supabase/migrations hay que añadirlo aquí y a schema_status()
 * (lo comprueban las pruebas).
 */
export const REQUIRED_MIGRATIONS = [
  '20261207000000_hogarin.sql',
  '20261208000000_planificar.sql',
  '20261209000000_personalizacion.sql',
  '20261210000000_orden_habitaciones.sql',
  '20261211000000_peticiones.sql',
  '20261212000000_estado_servidor.sql',
] as const;

/** Lo que responde schema_status(); null si el servidor aún no tiene esa función. */
export type SchemaStatus = { known: string[]; missing: string[] } | null;

/**
 * Archivos que faltan por ejecutar en Supabase, en orden. Sin schema_status() falta al menos
 * la migración que la crea; las anteriores que falten se verán al volver a comprobar.
 */
export function missingMigrations(status: SchemaStatus): string[] {
  if (!status) return REQUIRED_MIGRATIONS.filter((m) => m >= '20261212000000');
  const known = new Set(status.known);
  const missing = new Set(status.missing);
  return REQUIRED_MIGRATIONS.filter((m) => missing.has(m) || !known.has(m));
}

const PREFIX = 'Al servidor le faltan migraciones: ';

export function missingMigrationsError(files: string[]): Error {
  return new Error(PREFIX + files.join(', '));
}

/** Los archivos de un error de missingMigrationsError, o null si es otro error. */
export function parseMissingMigrations(message: string): string[] | null {
  const at = message.indexOf(PREFIX);
  if (at < 0) return null;
  return message
    .slice(at + PREFIX.length)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}
