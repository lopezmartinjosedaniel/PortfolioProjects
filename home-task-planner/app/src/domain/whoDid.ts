/** Quién hizo una tarea (0.37.0): textos y opciones, sin base de datos. */

export type Person = { id: string; name: string };

/** «ti», «Luis», «ti y Luis», «Ana, Luis y Eva». */
export function doneByLabel(ids: string[], people: Person[], meId: string | null): string {
  const names = ids.map((id) =>
    id === meId ? 'ti' : (people.find((p) => p.id === id)?.name ?? 'alguien'),
  );
  // «ti» al principio suena más natural.
  names.sort((a, b) => Number(b === 'ti') - Number(a === 'ti'));
  if (names.length <= 1) return names[0] ?? 'alguien';
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

/** Marca o desmarca a una persona en la selección de «¿Quién la hizo?» (0.37.1). */
export function toggleWho(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
}

/** Mismas personas, sin importar el orden. */
export function sameWho(a: string[], b: string[]): boolean {
  const sa = new Set(a);
  const sb = new Set(b);
  return sa.size === sb.size && [...sa].every((id) => sb.has(id));
}

/** Borrador de lo apuntado de una tarea hecha: quién y, si se edita, cuánto. */
export type DoneDraft = { memberIds: string[]; minutes?: number };

/** Qué ha cambiado respecto a lo guardado; vacío si nada (y entonces no hay que guardar). */
export function doneChanges(saved: DoneDraft, draft: DoneDraft): ('who' | 'minutes')[] {
  const out: ('who' | 'minutes')[] = [];
  if (!sameWho(saved.memberIds, draft.memberIds)) out.push('who');
  if (draft.minutes !== undefined && draft.minutes !== saved.minutes) out.push('minutes');
  return out;
}

/** Se puede guardar: hay cambios, alguien la hizo y los minutos son válidos. */
export function canSaveDone(saved: DoneDraft, draft: DoneDraft): boolean {
  if (draft.memberIds.length === 0) return false;
  if (draft.minutes !== undefined && !(draft.minutes >= 1 && draft.minutes <= 24 * 60)) {
    return false;
  }
  return doneChanges(saved, draft).length > 0;
}

/** Minutos con los botones − / +: de 5 en 5, entre 1 y 1440. */
export function stepMinutes(minutes: number, delta: number): number {
  const next = delta > 0 ? Math.floor(minutes / 5) * 5 + 5 : Math.ceil(minutes / 5) * 5 - 5;
  return Math.min(24 * 60, Math.max(1, next));
}
