/**
 * Bajar el ritmo (0.95, QD4): todas las tareas (de la casa o de una habitación) pasan a hacerse
 * menos a menudo, de una vez, con vista previa y «Deshacer». Las diarias, las de días concretos,
 * las encadenadas y las puntuales no cambian.
 */
export type RhythmStep = 25 | 50;
export const RHYTHM_STEPS: { value: RhythmStep; label: string }[] = [
  { value: 25, label: 'Un 25 % menos' },
  { value: 50, label: 'La mitad' },
];

export type RhythmTask = {
  id: string;
  title: string;
  roomId: string;
  wholeHouse: boolean;
  frequencyDays: number;
  estMinutes: number;
  oneOff: boolean;
  recurrence: string | null;
  afterTaskId: string | null;
};

export type RhythmChange = { id: string; title: string; from: number; to: number };

/** Nueva frecuencia: 25 % menos a menudo (× 4/3) o la mitad (× 2); al menos un día más. */
export function slowerFrequency(days: number, step: RhythmStep): number {
  const next = step === 50 ? days * 2 : Math.round((days * 4) / 3);
  return Math.min(365, Math.max(days + 1, next));
}

export function rhythmPlan(
  tasks: RhythmTask[],
  roomId: string | null,
  step: RhythmStep,
): RhythmChange[] {
  return tasks
    .filter(
      (t) =>
        (roomId === null || (!t.wholeHouse && t.roomId === roomId)) &&
        !t.oneOff &&
        !t.recurrence &&
        !t.afterTaskId &&
        t.frequencyDays > 1 &&
        t.frequencyDays < 365,
    )
    .map((t) => ({
      id: t.id,
      title: t.title,
      from: t.frequencyDays,
      to: slowerFrequency(t.frequencyDays, step),
    }));
}

/** Minutos a la semana que se ahorra el hogar con el cambio. */
export function weeklyMinutesSaved(changes: RhythmChange[], tasks: RhythmTask[]): number {
  const minutes = new Map(tasks.map((t) => [t.id, t.estMinutes]));
  const saved = changes.reduce((s, c) => s + (minutes.get(c.id) ?? 0) * (7 / c.from - 7 / c.to), 0);
  return Math.round(saved);
}
