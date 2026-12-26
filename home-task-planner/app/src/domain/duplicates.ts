/**
 * Tareas duplicadas (espec. HU4.9, 0.37.0): dos tareas de la misma habitación con un nombre
 * casi igual. Se compara sin tildes, mayúsculas, signos ni palabras vacías, y con plurales
 * simples («Fregar los platos» ≈ «fregar plato»).
 */
import { fold } from './quickAdd';

const STOPWORDS = new Set([
  'el',
  'la',
  'los',
  'las',
  'lo',
  'un',
  'una',
  'unos',
  'unas',
  'de',
  'del',
  'al',
  'a',
  'y',
  'e',
  'en',
  'con',
  'por',
  'para',
  'mi',
  'mis',
  'su',
  'sus',
]);

/** Quita el plural más común: «platos» → «plato», «sabanas» → «sabana», «toallas» → «toalla». */
function singular(word: string): string {
  if (word.length > 4 && /[^aeiou]es$/.test(word) && !/(ces|ses)$/.test(word)) {
    return word.slice(0, -2);
  }
  if (word.length > 3 && word.endsWith('s')) return word.slice(0, -1);
  return word;
}

/** Palabras que cuentan del nombre. */
export function titleWords(title: string): string[] {
  return fold(title)
    .replace(/[^a-z0-9ñ\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !STOPWORDS.has(w))
    .map(singular);
}

/**
 * Se parecen si tienen las mismas palabras, o si comparten casi todas
 * (al menos 3 de cada 4 entre las dos y, como mínimo, dos en común).
 */
export function similarTitles(a: string, b: string): boolean {
  const wa = new Set(titleWords(a));
  const wb = new Set(titleWords(b));
  if (wa.size === 0 || wb.size === 0) return false;
  const common = [...wa].filter((w) => wb.has(w)).length;
  const union = new Set([...wa, ...wb]).size;
  if (common === union) return true;
  return common >= 2 && common / union >= 0.75;
}

export type DupCandidate = { id: string; title: string; roomId: string };

/** La primera tarea parecida en alguna de esas habitaciones (al crear o renombrar). */
export function findDuplicate<T extends DupCandidate>(
  title: string,
  roomIds: string[],
  tasks: T[],
  exceptId?: string,
): T | null {
  if (!title.trim()) return null;
  return (
    tasks.find(
      (t) => t.id !== exceptId && roomIds.includes(t.roomId) && similarTitles(title, t.title),
    ) ?? null
  );
}

/** Ajuste de este móvil con las parejas marcadas como «No son la misma». */
export const DUPLICATES_DISMISSED_KEY = 'duplicados.descartados';

/** Clave de una pareja, igual en cualquier orden. */
export function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/**
 * Parejas de tareas parecidas en la misma habitación, sin las que ya se marcaron
 * como distintas. Cada pareja va en el orden en que llegaron (la primera, la más antigua).
 */
export function duplicatePairs<T extends DupCandidate>(
  tasks: T[],
  dismissed: Set<string> = new Set(),
): [T, T][] {
  const out: [T, T][] = [];
  for (let i = 0; i < tasks.length; i++) {
    for (let j = i + 1; j < tasks.length; j++) {
      const [a, b] = [tasks[i], tasks[j]];
      if (a.roomId !== b.roomId || dismissed.has(pairKey(a.id, b.id))) continue;
      if (similarTitles(a.title, b.title)) out.push([a, b]);
    }
  }
  return out;
}

/** Guardado de las parejas que no son la misma, como «a|b,c|d». */
export function parseDismissed(value: string | null): Set<string> {
  return new Set((value ?? '').split(',').filter(Boolean));
}

/** Para los formularios: busca una parecida entre las tareas (con su habitación). */
export function duplicateLookup<T extends DupCandidate & { roomName: string }>(
  tasks: T[],
  exceptId?: string,
) {
  return (title: string, roomIds: string[]) => {
    const t = findDuplicate(title, roomIds, tasks, exceptId);
    return t ? { id: t.id, title: t.title, roomName: t.roomName } : null;
  };
}
