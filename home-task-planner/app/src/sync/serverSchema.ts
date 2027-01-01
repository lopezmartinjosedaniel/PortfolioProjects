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
  '20261213000000_versiones.sql',
  '20261214000000_puntuales.sql',
  '20261215000000_admins.sql',
  '20261216000000_avisos_push.sql',
  '20261217000000_reparto.sql',
  '20261218000000_sin_movil.sql',
  '20261219000000_encadenadas.sql',
  '20261220000000_gastos.sql',
  '20261221000000_dias_concretos.sql',
  '20261222000000_gastos_hogar.sql',
  '20261223000000_pasos.sql',
  '20261224000000_sugerencias.sql',
  '20261225000000_eliminadas.sql',
  '20261226000000_momento.sql',
  '20261227000000_toda_la_casa.sql',
  '20261228000000_seguridad.sql',
  '20261229000000_limites.sql',
  '20261230000000_nota.sql',
  '20261231000000_lote.sql',
  '20270101000000_datos.sql',
  '20270102000000_avisos.sql',
  '20270103000000_creador.sql',
  '20270104000000_uso.sql',
  '20270105000000_embudo.sql',
  '20270106000000_restaurar.sql',
  '20270107000000_limites_uso.sql',
  '20270108000000_grupo.sql',
  '20270109000000_la_hago_yo.sql',
  '20270110000000_reparto_auto.sql',
  '20270111000000_revision_reparto.sql',
  '20270112000000_seguridad_6.sql',
  '20270113000000_seguridad_7.sql',
  '20270114000000_seguridad_8.sql',
  '20270115000000_conexion.sql',
  '20270116000000_seguridad_9.sql',
  '20270117000000_seguridad_10.sql',
  '20270118000000_seguridad_11.sql',
  '20270119000000_seguridad_12.sql',
  '20270120000000_gracias.sql',
  '20270127000000_duracion.sql',
  '20270203000000_temporada.sql',
  '20270210000000_ausencias_horas.sql',
  '20270217000000_a_fondo.sql',
  '20270224000000_mantenimiento.sql',
  '20270303000000_lo_que_no_se_ve.sql',
  '20270310000000_reportar_error.sql',
  '20270317000000_quien_puede.sql',
  '20270318000000_priorizar.sql',
  '20270325000000_pagos_compartidos.sql',
  '20270401000000_mensajes.sql',
  '20270408000000_salud.sql',
  '20270415000000_orden_logico.sql',
  '20270422000000_seguridad_13.sql',
  '20270429000000_reto_hogar.sql',
  '20270506000000_dispositivos.sql',
  '20270513000000_avisos_web.sql',
] as const;

/** Lo que responde schema_status(); null si el servidor aún no tiene esa función. */
export type SchemaStatus = { known: string[]; missing: string[]; min_app?: string } | null;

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

/** Compara versiones «1.2.3»: negativo si a < b. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/** La versión mínima que pide el servidor, si esta app es más antigua (pendientes D5). */
export function requiredAppVersion(status: SchemaStatus, appVersion: string): string | null {
  const min = status?.min_app;
  return min && compareVersions(appVersion, min) < 0 ? min : null;
}

const UPDATE_PREFIX = 'Esta versión de la app es antigua; hace falta la ';

export function appUpdateError(appVersion: string, min: string): Error {
  return new Error(`${UPDATE_PREFIX}${min} o posterior (tienes la ${appVersion})`);
}

/** La versión mínima de un error de appUpdateError, o null si es otro error. */
export function parseAppUpdate(message: string): string | null {
  const at = message.indexOf(UPDATE_PREFIX);
  if (at < 0) return null;
  return message.slice(at + UPDATE_PREFIX.length).split(' ')[0] ?? null;
}
