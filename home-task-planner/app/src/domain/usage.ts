/**
 * Análisis de uso (0.70, aprobado en el lienzo, sección 9). Lo puro: nombres de eventos,
 * pantallas, sesiones, rotación del id de instalación y limpieza de errores. Solo se envía con
 * permiso; nunca nombres, títulos, notas ni el id de la cuenta.
 */
export const USAGE_EVENTS = [
  'pantalla',
  'sesion.inicio',
  'bienvenida.paso1',
  'bienvenida.paso2',
  'bienvenida.paso3',
  'bienvenida.paso4',
  'bienvenida.paso5',
  'bienvenida.rapido',
  'hogar.creado',
  'hogar.unido',
  'tutorial.fin',
  'primeros.oculto',
  'tarea.hecha',
  'tarea.aplazada',
  'tarea.creada',
  'invitar.abierto',
  'invitar.compartido',
  'avisos.explicacion',
  'avisos.activar',
  'avisos.permitidos',
  'avisos.denegados',
  'widget.anadir',
  'anual.compartido',
  'datos.exportados',
  'error',
] as const;
export type UsageEventName = (typeof USAGE_EVENTS)[number];

/** Una sesión acaba tras 30 minutos sin actividad. */
export const SESSION_GAP_MS = 30 * 60 * 1000;
/** El id de instalación cambia cada 90 días (y los datos se borran a los 90). */
export const INSTALL_ROTATE_DAYS = 90;
/** Lo que se guarda en el móvil a la espera de enviar. */
export const QUEUE_MAX = 300;

/** «/(tabs)/index» → «/hoy»; «/tarea/[id]» se queda así (sin el id). */
export function screenName(segments: string[]): string {
  const parts = segments.filter((s) => !(s.startsWith('(') && s.endsWith(')')));
  if (parts.length === 0 || (parts.length === 1 && parts[0] === 'index')) return '/hoy';
  const name = '/' + parts.join('/');
  return name
    .toLowerCase()
    .replace(/[^a-z0-9_/[\]-]/g, '')
    .slice(0, 80);
}

export function newSession(lastAt: number | null, now: number): boolean {
  return lastAt === null || now - lastAt > SESSION_GAP_MS;
}

export function shouldRotate(since: string, today: string): boolean {
  const days = (Date.parse(today) - Date.parse(since)) / 86_400_000;
  return !(days >= 0 && days < INSTALL_ROTATE_DAYS);
}

/**
 * Error para enviar: primera línea y hasta 3 líneas de la traza; sin lo que va entre comillas
 * (títulos, nombres) ni números largos. Máximo 300 caracteres.
 */
export function cleanError(message: string): string {
  const lines = message
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const kept = [
    lines[0] ?? '',
    ...lines
      .slice(1)
      .filter((l) => l.startsWith('at '))
      .slice(0, 3),
  ];
  return kept
    .join('\n')
    .replace(/«[^»]*»/g, '«…»')
    .replace(/"[^"\n]*"/g, '"…"')
    .replace(/'[^'\n]*'/g, "'…'")
    .replace(/\d{4,}/g, '…')
    .slice(0, 300);
}

export function peopleBucket(n: number): '1' | '2' | '3+' {
  return n <= 1 ? '1' : n === 2 ? '2' : '3+';
}

/** Funnels del panel (pasos en orden). */
export const FUNNELS: { key: string; label: string; steps: UsageEventName[] }[] = [
  {
    key: 'bienvenida',
    label: 'Bienvenida',
    steps: [
      'bienvenida.paso1',
      'bienvenida.paso2',
      'bienvenida.paso3',
      'bienvenida.paso4',
      'bienvenida.paso5',
      'bienvenida.paso5',
      'hogar.creado',
      'tarea.hecha',
    ],
  },
  { key: 'invitar', label: 'Invitar', steps: ['invitar.abierto', 'invitar.compartido'] },
  {
    key: 'avisos',
    label: 'Avisos',
    steps: ['avisos.explicacion', 'avisos.activar', 'avisos.permitidos'],
  },
  {
    key: 'activacion',
    label: 'Activación',
    steps: ['hogar.creado', 'tarea.hecha', 'tarea.creada'],
  },
];

/** Nombres para el panel. */
export const EVENT_LABELS: Partial<Record<UsageEventName, string>> = {
  'bienvenida.paso1': 'Paso 1: hogar y nombre',
  'bienvenida.paso2': 'Paso 2: quién vive',
  'bienvenida.paso3': 'Paso 3: habitaciones',
  'bienvenida.paso4': 'Paso 4: aparatos',
  'bienvenida.paso5': 'Paso 5: tareas y exigencia',
  'hogar.creado': 'Crea el hogar',
  'tarea.hecha': 'Marca una tarea',
  'tarea.creada': 'Crea una tarea',
  'invitar.abierto': 'Abre Invitar',
  'invitar.compartido': 'Comparte la invitación',
  'avisos.explicacion': 'Ve la explicación',
  'avisos.activar': 'Toca «Activar avisos»',
  'avisos.permitidos': 'Permite en Android',
};
