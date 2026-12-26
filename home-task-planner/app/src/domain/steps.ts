/** Pasos de una tarea (HU4.6): una lista opcional que se marca mientras se hace. */

export const MAX_STEPS = 20;
export const MAX_STEP_LENGTH = 80;

/** Un paso en el formulario: `id` null si es nuevo. */
export type StepDraft = { id: string | null; title: string };

/** Un paso guardado. */
export type StepRow = { id: string; title: string; position: number; checkedAt: string | null };

/** Quita los vacíos y espacios, recorta los largos y se queda con los primeros MAX_STEPS. */
export function cleanSteps(drafts: StepDraft[]): StepDraft[] {
  return drafts
    .map((d) => ({
      id: d.id,
      title: d.title.trim().replace(/\s+/g, ' ').slice(0, MAX_STEP_LENGTH),
    }))
    .filter((d) => d.title.length > 0)
    .slice(0, MAX_STEPS);
}

export type StepChanges = {
  insert: { title: string; position: number }[];
  update: { id: string; title: string; position: number }[];
  remove: string[];
};

/**
 * Lo que hay que cambiar para pasar de los pasos guardados a los del formulario. Los que
 * siguen conservan su id (y su marca); solo se tocan los que cambian de nombre o de sitio.
 */
export function planSteps(existing: StepRow[], drafts: StepDraft[]): StepChanges {
  const clean = cleanSteps(drafts);
  const byId = new Map(existing.map((s) => [s.id, s]));
  const kept = new Set<string>();
  const out: StepChanges = { insert: [], update: [], remove: [] };
  clean.forEach((d, position) => {
    const old = d.id ? byId.get(d.id) : undefined;
    if (!old || kept.has(old.id)) {
      out.insert.push({ title: d.title, position });
      return;
    }
    kept.add(old.id);
    if (old.title !== d.title || old.position !== position) {
      out.update.push({ id: old.id, title: d.title, position });
    }
  });
  out.remove = existing.filter((s) => !kept.has(s.id)).map((s) => s.id);
  return out;
}

export type StepProgress = { done: number; total: number };

export function stepProgress(steps: { checkedAt: string | null }[]): StepProgress {
  return { done: steps.filter((s) => s.checkedAt !== null).length, total: steps.length };
}

/** «2/5 pasos»; vacío si no tiene. */
export function stepsLabel(p: StepProgress | undefined): string {
  if (!p || p.total === 0) return '';
  return `${p.done}/${p.total} ${p.total === 1 ? 'paso' : 'pasos'}`;
}
