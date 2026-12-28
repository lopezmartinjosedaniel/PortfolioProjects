/**
 * «Dar las gracias» (0.92, QB4; lienzo de UX 10.2): en lo que hizo otra persona sale «Gracias».
 * Se guarda en el registro como lista JSON de quién las dio. Sin puntos ni ranking.
 */
const ID = /^[A-Za-z0-9_-]{1,64}$/;
/** Como mucho, las personas de un hogar (el servidor también lo limita). */
const MAX = 6;

export function parseThanks(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const list: unknown = JSON.parse(value);
    if (!Array.isArray(list)) return [];
    return [...new Set(list.filter((x): x is string => typeof x === 'string' && ID.test(x)))].slice(
      0,
      MAX,
    );
  } catch {
    return [];
  }
}

/** Da o quita las gracias de `memberId`; null si ya no queda nadie. */
export function toggleThanks(value: string | null, memberId: string, on: boolean): string | null {
  const list = parseThanks(value).filter((id) => id !== memberId);
  if (on) list.push(memberId);
  return list.length ? JSON.stringify(list.slice(-MAX)) : null;
}

/** Se pueden dar las gracias si lo hizo alguien y no fui yo (tampoco en una conjunta mía). */
export function canThank(doneBy: string[], meId: string | null): boolean {
  return !!meId && doneBy.length > 0 && !doneBy.includes(meId);
}

/** Clave de un aviso de gracias ya enseñado. */
export const thanksKey = (completionId: string, fromId: string) => `${completionId}:${fromId}`;

export type ThanksRecord = { completionId: string; taskTitle: string; thanks: string[] };

/**
 * Gracias recibidas que aún no se avisaron: de los registros en que participé, quién (que no
 * sea yo) dio las gracias y no está en `notified`.
 */
export function newThanks(
  records: ThanksRecord[],
  meId: string,
  notified: Set<string>,
): { completionId: string; taskTitle: string; fromId: string }[] {
  const out: { completionId: string; taskTitle: string; fromId: string }[] = [];
  for (const r of records) {
    for (const from of r.thanks) {
      if (from === meId || notified.has(thanksKey(r.completionId, from))) continue;
      out.push({ completionId: r.completionId, taskTitle: r.taskTitle, fromId: from });
    }
  }
  return out;
}

/** «2 gracias esta semana, la mayoría por «Fregar los platos»» para el resumen semanal. */
export function thanksSummary(received: { taskTitle: string }[]): string | null {
  if (received.length === 0) return null;
  const counts = new Map<string, number>();
  for (const r of received) counts.set(r.taskTitle, (counts.get(r.taskTitle) ?? 0) + 1);
  const [top, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  const total = received.length === 1 ? '1 gracias' : `${received.length} gracias`;
  if (received.length === 1) return `${total} esta semana, por «${top}».`;
  return n > 1 ? `${total} esta semana, la mayoría por «${top}».` : `${total} esta semana.`;
}
