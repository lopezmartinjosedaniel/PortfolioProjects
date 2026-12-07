import { defaultMinutes } from './schedule';

export type TimerState = {
  /** Instantes en milisegundos (epoch). */
  startedAt: number;
  pausedAt: number | null;
  /** Tiempo total en pausa ya cerrado. */
  pausedMs: number;
};

/**
 * Tiempo transcurrido. Se calcula a partir de la hora de inicio y las pausas,
 * así que es correcto aunque Android cierre la app.
 */
export function elapsedMs(timer: TimerState, now: number): number {
  const end = timer.pausedAt ?? now;
  return Math.max(0, end - timer.startedAt - timer.pausedMs);
}

/** 754 000 ms → «12:34»; con horas, «1:02:03». */
export function formatClock(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** Minutos a guardar: redondeados y como mínimo 1. */
export function minutesFromMs(ms: number): number {
  return Math.max(1, Math.round(ms / 60_000));
}

export function median(values: number[]): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Duración estimada de una tarea (espec. §4 y M7).
 * `measurements`: minutos medidos, del más reciente al más antiguo.
 * Una medición mayor que 3× la mediana de todas se guarda pero no cuenta.
 * Se usa la mediana de las últimas 5 válidas; sin datos, el valor por intensidad.
 */
export function estimateMinutes(measurements: number[], intensity: 1 | 2 | 3): number {
  if (measurements.length === 0) return defaultMinutes(intensity);
  const limit = 3 * median(measurements);
  const valid = measurements.filter((m) => m <= limit).slice(0, 5);
  return Math.max(1, Math.round(median(valid)));
}

/**
 * Huella del estado del temporizador. Viaja en su notificación: si al pulsar un botón
 * el estado ya cambió (p. ej. una pulsación repetida o atrasada), la acción se ignora.
 */
export function timerStamp(timer: TimerState & { id: string }): string {
  return `${timer.id}|${timer.pausedAt ?? ''}|${timer.pausedMs}`;
}
