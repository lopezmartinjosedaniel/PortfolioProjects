/**
 * Reportar un error (0.100, lienzo 35, RE1–RE5): un formulario con un solo campo obligatorio
 * («¿Qué falla?») y el resto con chips o texto corto, para que los reportes sean comparables.
 * Sin base de datos ni red: el envío reutiliza el buzón de sugerencias (`lib/feedback.ts`).
 */

export const BUG_TITLE_MAX = 200;
export const BUG_FIELD_MAX = 300;
/** Pantallas recientes que se guardan (y se adjuntan solo si se marca). */
export const TRAIL_MAX = 8;

/** Qué ha hecho la app. */
export const BUG_RESULTS = [
  { value: 'nada', label: 'No hizo nada' },
  { value: 'cerro', label: 'Se cerró' },
  { value: 'mensaje', label: 'Un mensaje de error' },
  { value: 'se_ve_mal', label: 'Se ve mal' },
  { value: 'datos', label: 'Datos raros' },
  { value: 'lento', label: 'Va muy lento' },
  { value: 'otro', label: 'Otra cosa' },
] as const;
export type BugResult = (typeof BUG_RESULTS)[number]['value'];

export const BUG_PLATFORMS = [
  { value: 'android', label: 'Android' },
  { value: 'ios', label: 'iOS' },
  { value: 'otro', label: 'Otro' },
] as const;
export type BugPlatform = (typeof BUG_PLATFORMS)[number]['value'];

/** Nombre de cada pantalla, por su ruta sin ids (`domain/usage.ts` › `screenName`). */
const SCREENS: Record<string, string> = {
  '/hoy': 'Hoy',
  '/calendario': 'Calendario',
  '/rutinas': 'Rutinas',
  '/habitaciones': 'Casa',
  '/hogar': 'Hogar',
  '/tarea/[id]': 'Ficha de tarea',
  '/tarea/editar': 'Editar tarea',
  '/tarea/nueva': 'Nueva tarea',
  '/habitacion/[id]': 'Habitación',
  '/habitacion/nueva': 'Nueva habitación',
  '/habitacion/urgente': 'Lo urgente',
  '/rutina/[id]': 'Rutina',
  '/rutina/nueva': 'Nueva rutina',
  '/rutina/recorrer': 'Recorrer una rutina',
  '/planificar': 'Planificar',
  '/estadisticas': 'Estadísticas',
  '/tu-ano': 'Tu año en casa',
  '/ajustes': 'Ajustes',
  '/ayuda': 'Pregúntale a Hogarín',
  '/buscar': 'Buscar',
  '/importar': 'Importar tareas',
  '/ritmo': 'Bajar el ritmo',
  '/aligerar': 'Pasar lo que sobra',
  '/ordenar': 'Mi orden',
  '/varias': 'Elegir varias',
  '/eliminadas': 'Eliminadas hace poco',
  '/logros': 'Logros',
  '/perfil': 'Tu rutina y preferencias',
  '/sugerencias': 'Sugerencias',
  '/tu': 'Lo tuyo',
  '/progreso': 'Progreso',
  '/a-fondo': 'Limpieza a fondo',
  '/frecuencia': 'Otro ritmo',
  '/como-repartimos': 'Cómo repartimos',
  '/ya-lo-hice': 'Ya lo hice',
  '/no-se-ve': 'Lo que no se ve',
  '/mantenimiento': 'Mantenimiento',
  '/aparato': 'Aparato',
  '/ausencias': 'Ausencias y vacaciones',
  '/copia': 'Copia de seguridad',
  '/privacidad': 'Privacidad y tus datos',
  '/comprobar-avisos': 'Comprobar avisos',
  '/exportar': 'Exportar mis datos',
  '/peticiones': 'Peticiones y avisos',
  '/resumen': 'Resumen semanal',
  '/resumen-mes': 'Resumen del mes',
  '/reparto': 'Reparto de la semana',
  '/gastos': 'Gastos del hogar',
  '/temporizador': 'Temporizador',
  '/tanda': 'Tengo X minutos',
  '/visitas': 'Visitas en casa',
  '/invitar': 'Invitar',
  '/widget': 'Widget',
};

/** Opciones de «¿Dónde?» que salen siempre, además de la pantalla de la que se viene. */
export const COMMON_PLACES = [
  'Hoy',
  'Ficha de tarea',
  'Calendario',
  'Casa',
  'Reparto de la semana',
  'Avisos',
  'Widget',
];

/** Nombre legible de una ruta; null si es la propia pantalla de reportar o no se conoce. */
export function screenLabel(route: string | null | undefined): string | null {
  if (!route || route === '/reportar' || route === '/sugerencia') return null;
  return SCREENS[route] ?? null;
}

/** Última pantalla conocida antes de abrir el formulario (la ruta más reciente primero). */
export function lastPlace(trail: string[]): string | null {
  for (let i = trail.length - 1; i >= 0; i--) {
    const label = screenLabel(trail[i]);
    if (label) return label;
  }
  return null;
}

/** Chips de «¿Dónde?»: la pantalla de la que se viene primero, sin repetir. */
export function placeOptions(from: string | null): string[] {
  return from ? [from, ...COMMON_PLACES.filter((p) => p !== from)] : [...COMMON_PLACES];
}

/** Añade una pantalla al rastro (sin repetir la última), con tope. */
export function pushTrail(trail: string[], route: string): string[] {
  if (trail[trail.length - 1] === route) return trail;
  return [...trail, route].slice(-TRAIL_MAX);
}

export type BugDraft = {
  /** ¿Qué falla? (obligatorio). */
  what: string;
  where: string | null;
  doing: string;
  expected: string;
  result: BugResult | null;
  /** Texto libre si «Otra cosa» o para añadir detalle a lo que ha hecho la app. */
  resultText: string;
  platform: BugPlatform;
  /** Lo que se adjunta siempre (RE3): versión, sistema y modelo. */
  app: string;
  os: string;
  model: string;
};

/** Campos estructurados que se guardan en el servidor (`feedback.report`). */
export type BugReport = {
  where: string | null;
  doing: string | null;
  expected: string | null;
  result: BugResult | null;
  result_text: string | null;
  platform: BugPlatform;
  app: string;
  os: string;
  model: string;
};

const cut = (s: string, max: number) => {
  const t = s.trim().replace(/\s+/g, ' ').slice(0, max);
  return t || null;
};

/** Qué falta para poder enviar; null si se puede. */
export function bugProblem(d: Pick<BugDraft, 'what'>): string | null {
  return d.what.trim() ? null : 'Cuenta qué falla.';
}

export const resultLabel = (r: BugResult | null) =>
  BUG_RESULTS.find((x) => x.value === r)?.label ?? null;

export const platformLabel = (p: BugPlatform) =>
  BUG_PLATFORMS.find((x) => x.value === p)?.label ?? p;

/** Dispositivo tal como se enseña y se envía: «Android 15 · Pixel 8». */
export function deviceLine(d: Pick<BugDraft, 'platform' | 'os' | 'model'>): string {
  if (d.platform !== 'android') return platformLabel(d.platform);
  return [`Android ${d.os}`.trim(), d.model].filter((x) => x && x !== '?').join(' · ');
}

/** Lo estructurado (RE4) y el texto del correo, ordenado por apartados. */
export function buildBugReport(d: BugDraft): { body: string; report: BugReport } | null {
  const what = cut(d.what, BUG_TITLE_MAX);
  if (!what) return null;
  const report: BugReport = {
    where: d.where ? cut(d.where, 60) : null,
    doing: cut(d.doing, BUG_FIELD_MAX),
    expected: cut(d.expected, BUG_FIELD_MAX),
    result: d.result,
    result_text: cut(d.resultText, BUG_FIELD_MAX),
    platform: d.platform,
    app: d.app.slice(0, 20),
    os: String(d.os).slice(0, 20),
    model: d.model.slice(0, 60),
  };
  const result = [resultLabel(report.result), report.result_text].filter(Boolean).join(': ');
  const lines = [
    what,
    '',
    `Dónde: ${report.where ?? '—'}`,
    `Qué estaba haciendo: ${report.doing ?? '—'}`,
    `Qué esperaba: ${report.expected ?? '—'}`,
    `Qué ha hecho la app: ${result || '—'}`,
    `Dispositivo: ${deviceLine(d) || platformLabel(d.platform)} · Hogarín ${report.app}`,
  ];
  return { body: lines.join('\n'), report };
}
