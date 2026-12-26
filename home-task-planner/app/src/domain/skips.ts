/**
 * «Eliminar tarea» de Hoy (0.44): se quita esta vez con un motivo y vuelve en su siguiente vez.
 * Los motivos se siguen en Estadísticas para ver qué tareas sobran o pesan.
 */
export type SkipReason = 'no_time' | 'not_needed' | 'other';

export const SKIP_REASONS: { id: SkipReason; label: string; hint: string }[] = [
  { id: 'no_time', label: 'No tengo tiempo', hint: 'Hoy no llego' },
  { id: 'not_needed', label: 'No es necesario', hint: 'Está bien como está' },
  { id: 'other', label: 'Otra', hint: 'Cuéntalo en una línea, si quieres' },
];

export const SKIP_LABEL: Record<SkipReason, string> = {
  no_time: 'No tengo tiempo',
  not_needed: 'No es necesario',
  other: 'Otra',
};

export const isSkipReason = (r: string): r is SkipReason =>
  r === 'no_time' || r === 'not_needed' || r === 'other';

/** Largo máximo de la nota de «Otra». */
export const SKIP_NOTE_MAX = 140;

export type SkipRecord = {
  taskId: string;
  title: string;
  reason: SkipReason;
  note: string | null;
};

export type SkipTaskStat = {
  taskId: string;
  title: string;
  count: number;
  /** Motivo más repetido (en empate, el primero de la lista de motivos). */
  reason: SkipReason;
  byReason: Record<SkipReason, number>;
};

export type SkipAdvice = {
  taskId: string;
  title: string;
  text: string;
  action: 'edit' | 'reparto';
};

/** Cuántas veces quitada para dar un consejo sobre la tarea. */
export const ADVICE_MIN = 2;

/**
 * Resumen de lo quitado en un periodo: por motivo (de más a menos), las tareas más quitadas y
 * un consejo para cada una que se haya quitado al menos `ADVICE_MIN` veces.
 */
export function skipStats(records: SkipRecord[]) {
  const byReason: Record<SkipReason, number> = { no_time: 0, not_needed: 0, other: 0 };
  const tasks = new Map<string, SkipTaskStat>();
  const notes: string[] = [];
  for (const r of records) {
    byReason[r.reason]++;
    const t = tasks.get(r.taskId) ?? {
      taskId: r.taskId,
      title: r.title,
      count: 0,
      reason: r.reason,
      byReason: { no_time: 0, not_needed: 0, other: 0 },
    };
    t.count++;
    t.byReason[r.reason]++;
    tasks.set(r.taskId, t);
    if (r.reason === 'other' && r.note) notes.push(r.note);
  }
  const order = SKIP_REASONS.map((x) => x.id);
  for (const t of tasks.values()) {
    t.reason = order.reduce(
      (best, id) => (t.byReason[id] > t.byReason[best] ? id : best),
      order[0],
    );
  }
  const top = [...tasks.values()].sort(
    (a, b) => b.count - a.count || a.title.localeCompare(b.title, 'es'),
  );
  const reasons = order
    .map((id) => ({ reason: id, count: byReason[id] }))
    .sort((a, b) => b.count - a.count || order.indexOf(a.reason) - order.indexOf(b.reason));
  const advice: SkipAdvice[] = top
    .filter((t) => t.count >= ADVICE_MIN)
    .map((t) => ({
      taskId: t.taskId,
      title: t.title,
      ...(t.reason === 'not_needed'
        ? {
            text: `«${t.title}» se ha quitado ${t.count} veces por no ser necesaria: quizá toca demasiado a menudo. Prueba a espaciarla.`,
            action: 'edit' as const,
          }
        : t.reason === 'no_time'
          ? {
              text: `«${t.title}» se ha quitado ${t.count} veces por falta de tiempo: repártela de otra forma o pásala a un día con más hueco.`,
              action: 'reparto' as const,
            }
          : {
              text: `«${t.title}» se ha quitado ${t.count} veces por otros motivos: revisa si sigue teniendo sentido así.`,
              action: 'edit' as const,
            }),
    }));
  return { total: records.length, reasons, top, advice, notes };
}
