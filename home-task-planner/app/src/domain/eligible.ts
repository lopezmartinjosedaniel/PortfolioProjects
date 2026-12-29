/**
 * «Quién puede hacerla» (0.101, lienzo 36, SB6): las personas entre las que rota una tarea.
 * Se guarda como ids separados por comas; null = todas las personas del hogar (por defecto).
 */
export function parseEligible(raw: string | null | undefined): string[] | null {
  if (!raw) return null;
  const ids = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return ids.length ? [...new Set(ids)] : null;
}

/** Qué guardar: null si están todas las personas del hogar (así las nuevas también entran). */
export function formatEligible(chosen: string[], everyone: string[]): string | null {
  const set = new Set(chosen.filter((id) => everyone.includes(id)));
  if (set.size === 0 || everyone.every((id) => set.has(id))) return null;
  return everyone.filter((id) => set.has(id)).join(',');
}

/** De quienes están en casa, quienes pueden hacerla. Sin lista, todas. */
export function eligibleAmong(present: string[], raw: string | null | undefined): string[] {
  const list = parseEligible(raw);
  return list ? present.filter((id) => list.includes(id)) : present;
}

/** Texto de la ficha: entre quiénes rota y, si no está nadie de ellas, el aviso (SB6.2). */
export function eligibleText(
  raw: string | null | undefined,
  people: { id: string; name: string }[],
  nobodyHome: boolean,
): string | null {
  const list = parseEligible(raw);
  if (!list) return null;
  const names = people.filter((p) => list.includes(p.id)).map((p) => p.name);
  if (names.length === 0) return null;
  if (nobodyHome) return 'Nadie de quien puede hacerla está en casa.';
  if (names.length === 1) return `Solo la puede hacer ${names[0]}.`;
  return `Rota entre ${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}.`;
}
