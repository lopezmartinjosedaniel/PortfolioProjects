import { FAMILIES } from './achievements';
import type { ISODate } from './dates';

/**
 * Vuestra historia (0.107, lienzo de UX 52.1, GM4 A): los hitos del hogar con su fecha, del más
 * nuevo al más viejo. Solo niveles de logros y el día en que se creó el hogar: nada por persona.
 */
export type Milestone = { day: ISODate; title: string; detail: string };

export function milestones(dates: Record<string, ISODate>, since: ISODate | null): Milestone[] {
  const out: Milestone[] = [];
  for (const [id, day] of Object.entries(dates)) {
    const [fam, n] = id.split(':');
    const family = FAMILIES.find((f) => f.id === fam);
    if (!family) continue;
    const level = family.levels.indexOf(Number(n));
    out.push({
      day,
      title: family.label(Number(n)),
      detail: `${family.title} · nivel ${level + 1} de ${family.levels.length}`,
    });
  }
  if (since) out.push({ day: since, title: 'Creasteis el hogar', detail: 'El principio de todo' });
  return out.sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : a.title < b.title ? -1 : 1));
}
