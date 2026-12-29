import { pushTrail } from '@/domain/bugReport';

/**
 * Últimas pantallas visitadas (0.100, RE2–RE3), solo en memoria: rellenan «¿Dónde?» al reportar
 * un error y, si se marca, se adjuntan. Son rutas sin ids (`/tarea/[id]`), nunca datos.
 */
let trail: string[] = [];

export function recordScreen(route: string) {
  trail = pushTrail(trail, route);
}

export const screenTrail = () => [...trail];

export function resetScreenTrailForTests() {
  trail = [];
}
