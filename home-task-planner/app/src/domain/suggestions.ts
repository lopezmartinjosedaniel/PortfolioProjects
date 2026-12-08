import type { DailyRoutine } from './profile';
import { ROOM_TEMPLATES } from './templates';
import { ALL_DAYS, type DayMinutes, type DaysMask } from './time';

export type Strictness = 'relaxed' | 'normal' | 'demanding';

/** Cuánto se alargan o acortan las frecuencias de las plantillas según la exigencia. */
export const STRICTNESS_FACTOR: Record<Strictness, number> = {
  relaxed: 1.5,
  normal: 1,
  demanding: 0.7,
};

export const STRICTNESS_LABEL: Record<Strictness, string> = {
  relaxed: 'Relajado',
  normal: 'Normal',
  demanding: 'Exigente',
};

const TEMPLATE_FREQUENCY = new Map(
  ROOM_TEMPLATES.flatMap((r) => r.tasks.map((t) => [t.title, t.frequencyDays] as const)),
);

/** Frecuencia sugerida: la de la plantilla ajustada a la exigencia (al menos 1 día). */
export function suggestedFrequency(base: number, strictness: Strictness): number {
  return Math.max(1, Math.round(base * STRICTNESS_FACTOR[strictness]));
}

export type FrequencySuggestion = { taskId: string; title: string; from: number; to: number };

/**
 * Tareas de plantilla cuya frecuencia no coincide con la sugerida para la exigencia.
 * Solo las que siguen con una frecuencia de la plantilla (la base o la de alguna
 * exigencia): una frecuencia elegida a mano no se toca.
 */
export function frequencySuggestions(
  tasks: { id: string; title: string; frequencyDays: number }[],
  strictness: Strictness,
): FrequencySuggestion[] {
  const out: FrequencySuggestion[] = [];
  for (const t of tasks) {
    const base = TEMPLATE_FREQUENCY.get(t.title);
    if (base === undefined) continue;
    const ours = (Object.keys(STRICTNESS_FACTOR) as Strictness[]).map((k) =>
      suggestedFrequency(base, k),
    );
    if (!ours.includes(t.frequencyDays)) continue;
    const to = suggestedFrequency(base, strictness);
    if (to !== t.frequencyDays)
      out.push({ taskId: t.id, title: t.title, from: t.frequencyDays, to });
  }
  return out;
}

export type RoutineSuggestion = {
  name: string;
  timeMinutes: DayMinutes;
  daysMask: DaysMask;
  taskIds: string[];
};

const MORNING = ['Hacer la cama'];
const EVENING = ['Fregar los platos', 'Recoger el salón', 'Limpiar la encimera', 'Sacar la basura'];

/**
 * Rutinas sugeridas (espec. HU2.2): «Mañana» al levantarse y «Antes de cenar» al
 * volver a casa, con las tareas diarias del hogar que encajan. Se omiten las que ya
 * existen (mismo nombre) o se quedarían vacías.
 */
export function routineSuggestions(
  r: DailyRoutine | null,
  tasks: { id: string; title: string }[],
  existingNames: string[],
): RoutineSuggestion[] {
  const pick = (titles: string[]) =>
    titles.flatMap((title) => tasks.filter((t) => t.title === title).map((t) => t.id));
  const wake = r?.wakeMinutes ?? 8 * 60;
  const back = r && r.awayMask !== 0 && r.awayTo !== null ? r.awayTo : 19 * 60;
  const candidates: RoutineSuggestion[] = [
    {
      name: 'Mañana',
      timeMinutes: Math.min(wake + 15, 23 * 60),
      daysMask: ALL_DAYS,
      taskIds: pick(MORNING),
    },
    {
      name: 'Antes de cenar',
      timeMinutes: Math.max(Math.min(back + 60, 22 * 60), 19 * 60),
      daysMask: ALL_DAYS,
      taskIds: pick(EVENING),
    },
  ];
  const taken = new Set(existingNames.map((n) => n.trim().toLowerCase()));
  return candidates.filter((c) => c.taskIds.length > 0 && !taken.has(c.name.toLowerCase()));
}
