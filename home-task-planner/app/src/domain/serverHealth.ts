/**
 * Salud del servidor (0.105, lienzo de Arquitectura y seguridad 1.1, MO2 B): lo que responde
 * server_health() y qué conviene mirar. Solo cifras agregadas, nunca nada de dentro de un hogar.
 */
export type ServerHealth = {
  households: number;
  households_active: number;
  households_new: number;
  people_seen: number;
  pushes: number;
  push_devices: number;
  feedback: number;
  feedback_unsent: number;
  errors: number;
  errors_prev: number;
  error_installs: number;
  sync_errors: number;
  sync_error_installs: number;
  installs: number;
  db_mb: number;
};

export type HealthAlert = { level: 'warn' | 'ok'; text: string };

/** Avisos para quien opera, con los mismos umbrales que la vigilancia diaria cuando aplican. */
export function healthAlerts(h: ServerHealth, limitMb = 500): HealthAlert[] {
  const out: HealthAlert[] = [];
  if (h.feedback_unsent > 0) {
    out.push({
      level: 'warn',
      text: `${h.feedback_unsent} ${h.feedback_unsent === 1 ? 'sugerencia no ha salido' : 'sugerencias no han salido'} por correo (¿clave de Resend?)`,
    });
  }
  if (h.sync_error_installs > 0 && h.sync_error_installs * 5 > Math.max(25, h.installs)) {
    out.push({
      level: 'warn',
      text: `Errores al sincronizar en ${h.sync_error_installs} de ${h.installs} instalaciones`,
    });
  }
  if (h.errors > 50 && h.errors > h.errors_prev * 3) {
    out.push({
      level: 'warn',
      text: 'Los errores de la app se han disparado frente al periodo anterior',
    });
  }
  if (h.db_mb >= limitMb * 0.8) {
    out.push({ level: 'warn', text: `La base ocupa ${h.db_mb} MB, más del 80 % del plan` });
  }
  if (out.length === 0) out.push({ level: 'ok', text: 'Todo en orden' });
  return out;
}
