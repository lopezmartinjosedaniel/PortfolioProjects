/**
 * Avisos con la pantalla bloqueada (0.88, PB1–PB5). Ajuste de cada móvil, no se sincroniza.
 * - «Mostrar todo»: como siempre.
 * - «Sin nombres»: el aviso dice que hay algo, no qué, y sin botones (Android no dice a la app
 *   si el móvil estará bloqueado cuando salte, así que vale también desbloqueado).
 * - «No mostrar»: canales de Android que no salen en la pantalla bloqueada; completos al
 *   desbloquear.
 */
export type LockLevel = 'all' | 'generic' | 'hidden';

export const LOCK_SCREEN_KEY = 'avisos.bloqueada';

export const LOCK_LEVELS: { value: LockLevel; label: string; help: string }[] = [
  { value: 'all', label: 'Mostrar todo', help: 'Como ahora: tarea, habitación y quién pide qué.' },
  {
    value: 'generic',
    label: 'Sin nombres',
    help: '«Tienes una tarea ahora». La tarea, al abrir Hogarín.',
  },
  {
    value: 'hidden',
    label: 'No mostrar',
    help: 'Nada con el móvil bloqueado; completos al desbloquear.',
  },
];

export function parseLockLevel(value: string | null | undefined): LockLevel {
  return value === 'generic' || value === 'hidden' ? value : 'all';
}

export function lockLevelLabel(level: LockLevel): string {
  return LOCK_LEVELS.find((l) => l.value === level)!.label;
}

/** Canal de Android según el nivel: «No mostrar» usa uno aparte, oculto en la pantalla bloqueada. */
export function lockChannel(base: string, level: LockLevel): string {
  return level === 'hidden' ? `${base}-oculto` : base;
}

export type NoticeKind =
  | 'task'
  | 'group'
  | 'digest'
  | 'routine'
  | 'weekly'
  | 'request-in'
  | 'request-update'
  | 'timer-running'
  | 'timer-paused'
  | 'timer-done'
  | 'thanks'
  | 'messages';

export type NoticeContent = { title: string; body: string; categoryIdentifier?: string };

/**
 * Texto del aviso según el nivel. Con «Sin nombres» no queda ni la tarea, ni la habitación, ni
 * quién pide qué, y se quitan los botones (marcar sin ver cuál es lleva a errores).
 */
export function lockContent(level: LockLevel, kind: NoticeKind, c: NoticeContent): NoticeContent {
  if (level !== 'generic') return c;
  switch (kind) {
    case 'task':
      return { title: 'Tienes una tarea ahora', body: 'Toca para verla.' };
    case 'group':
    case 'digest':
      // Sus títulos ya solo dicen cuántas y a qué hora («3 tareas para las 18:00»).
      return { title: c.title, body: 'Toca para verlas.' };
    case 'routine':
      return { title: 'Es la hora de una rutina', body: 'Toca para verla.' };
    case 'weekly':
      return { title: c.title, body: 'Toca para verlo.' };
    case 'request-in':
      return { title: 'Tienes una petición nueva', body: 'Toca para verla.' };
    case 'request-update':
      return { title: 'Novedad en tus peticiones', body: 'Toca para verla.' };
    case 'timer-running':
      return { title: 'Cronometrando una tarea', body: c.body };
    case 'timer-paused':
      return { title: 'Temporizador en pausa', body: c.body };
    case 'timer-done':
      return { title: 'Tarea hecha', body: c.body };
    case 'thanks':
      return { title: 'Te han dado las gracias', body: 'Toca para verlo.' };
    case 'messages':
      return { title: 'Mensajes nuevos del hogar', body: 'Toca para verlos.' };
  }
}
