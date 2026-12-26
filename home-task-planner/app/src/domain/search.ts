import { fold } from './quickAdd';

/**
 * Búsqueda global de tareas (0.40, propuesta 14 del benchmark): por nombre, habitación o
 * pasos, sin tildes ni mayúsculas. Cada palabra buscada tiene que aparecer en alguno de
 * los tres; primero lo que coincide en el nombre.
 */

export type SearchItem = { id: string; title: string; roomName: string; steps: string[] };

export type SearchHit<T extends SearchItem> = {
  item: T;
  /** Dónde coincide mejor: nombre, habitación o un paso. */
  field: 'title' | 'room' | 'step';
  /** El paso que coincide, si la coincidencia está en los pasos. */
  step?: string;
};

const words = (q: string) =>
  fold(q)
    .split(/[^a-z0-9ñ]+/)
    .filter(Boolean);

export function searchTasks<T extends SearchItem>(query: string, items: T[]): SearchHit<T>[] {
  const terms = words(query);
  if (terms.length === 0) return [];
  const scored: { hit: SearchHit<T>; score: number }[] = [];
  for (const item of items) {
    const title = fold(item.title);
    const room = fold(item.roomName);
    const steps = item.steps.map(fold);
    const all = [title, room, ...steps].join(' ');
    if (!terms.every((t) => all.includes(t))) continue;
    const inTitle = terms.every((t) => title.includes(t));
    const step = item.steps.find((_, i) => terms.some((t) => steps[i].includes(t)));
    let score: number;
    let field: SearchHit<T>['field'];
    if (inTitle) {
      field = 'title';
      // Empieza igual que lo buscado > alguna palabra del nombre empieza así > contiene.
      score = title.startsWith(terms.join(' '))
        ? 0
        : terms.every((t) => title.split(/\s+/).some((w) => w.startsWith(t)))
          ? 1
          : 2;
    } else if (terms.some((t) => title.includes(t) || room.includes(t)) && !step) {
      field = 'room';
      score = 3;
    } else if (step && !terms.some((t) => title.includes(t) || room.includes(t))) {
      field = 'step';
      score = 5;
    } else {
      // Mezcla (p. ej. «baño espejo»: habitación + paso o nombre).
      field = step ? 'step' : 'room';
      score = 4;
    }
    scored.push({ hit: { item, field, ...(field === 'step' && step ? { step } : {}) }, score });
  }
  return scored
    .sort((a, b) => a.score - b.score || a.hit.item.title.localeCompare(b.hit.item.title, 'es'))
    .map((s) => s.hit);
}
