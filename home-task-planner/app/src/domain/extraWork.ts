import type { ISODate } from './dates';

/**
 * Lo que no se ve (0.99, lienzo de UX 34, QE1 A): apuntar en dos toques algo hecho que no era
 * una tarea («Pedir cita del pediatra · 15 min»). No crea una tarea: cuenta en la carga del
 * reparto (como una tarea normal, sin intensidad) y en el resumen semanal, aparte, como «Lo que
 * no se ve», para que se vea el trabajo de organizar. Sin base de datos.
 */

export type ExtraKind = 'gestiones' | 'planificar' | 'cuidados' | 'recados' | 'arreglos' | 'otro';

export const EXTRA_KINDS: { id: ExtraKind; label: string; emoji: string }[] = [
  { id: 'gestiones', label: 'Gestiones y papeles', emoji: '📋' },
  { id: 'planificar', label: 'Planificar', emoji: '🗓️' },
  { id: 'cuidados', label: 'Cuidados', emoji: '🧸' },
  { id: 'recados', label: 'Recados', emoji: '🛍️' },
  { id: 'arreglos', label: 'Arreglos y avisos', emoji: '🔧' },
  { id: 'otro', label: 'Otro', emoji: '✨' },
];

export const isExtraKind = (v: unknown): v is ExtraKind =>
  typeof v === 'string' && EXTRA_KINDS.some((k) => k.id === v);

export const extraKindLabel = (k: string | null) =>
  EXTRA_KINDS.find((x) => x.id === k)?.label ?? 'Otro';

/** Minutos de los atajos. */
export const EXTRA_MINUTES = [5, 15, 30, 60] as const;
export const EXTRA_MAX_MINUTES = 600;
export const EXTRA_TITLE_MAX = 80;
/** Ideas para el campo vacío. */
export const EXTRA_EXAMPLES = [
  'Pedir cita del pediatra',
  'Pensar el menú de la semana',
  'Pedir presupuesto de la caldera',
  'Llamar al seguro',
  'Hacer la lista de la compra',
];

const RULES: [ExtraKind, RegExp][] = [
  [
    'gestiones',
    /\b(cita|seguro|banco|papeles?|factura|recibo|renta|impuestos?|formulario|trámite|matrícula|colegio|médico|pediatra|llamar|correo|contrato)\b/,
  ],
  [
    'planificar',
    /\b(menú|planificar|organizar|lista|calendario|vacaciones|cumpleaños|regalos?|reservar|pensar)\b/,
  ],
  [
    'cuidados',
    /\b(niñ[oa]s?|bebé|abuel[oa]s?|deberes|baño de|acostar|recoger a|llevar a|cuidar|medicinas?)\b/,
  ],
  [
    'arreglos',
    /\b(presupuesto|fontanero|electricista|técnico|avería|arreglar|reparar|caldera|instalar)\b/,
  ],
  ['recados', /\b(farmacia|correos|devolver|recoger|recado|tintorería|ferretería)\b/],
];

/** Tipo según el título (el primero que coincida), u «otro». */
export function guessExtraKind(title: string): ExtraKind {
  const t = title.toLowerCase();
  for (const [kind, re] of RULES) if (re.test(t)) return kind;
  return 'otro';
}

export type ExtraInput = { title: string; minutes: number; kind: string | null };

/** Comprueba lo que se apunta; devuelve el motivo si no vale, o null si vale. */
export function extraProblem(input: ExtraInput): string | null {
  const title = input.title.trim();
  if (!title) return 'Escribe qué has hecho.';
  if (title.length > EXTRA_TITLE_MAX) return `Como mucho ${EXTRA_TITLE_MAX} letras.`;
  if (!Number.isInteger(input.minutes) || input.minutes < 1 || input.minutes > EXTRA_MAX_MINUTES) {
    return 'Elige cuánto tiempo te llevó.';
  }
  if (input.kind !== null && !isExtraKind(input.kind)) return 'Tipo desconocido.';
  return null;
}

export type ExtraRecord = { memberId: string; minutes: number; doneOn: ISODate; title: string };

/** Minutos y títulos de lo que no se ve de cada persona entre dos días (incluidos). */
export function extraByMember(
  records: ExtraRecord[],
  from: ISODate,
  to: ISODate,
): Map<string, { minutes: number; titles: string[] }> {
  const out = new Map<string, { minutes: number; titles: string[] }>();
  for (const r of records) {
    if (r.doneOn < from || r.doneOn > to) continue;
    const cur = out.get(r.memberId) ?? { minutes: 0, titles: [] };
    cur.minutes += r.minutes;
    if (!cur.titles.includes(r.title)) cur.titles.push(r.title);
    out.set(r.memberId, cur);
  }
  return out;
}

/** «Cita del pediatra, presupuesto de la caldera y 2 más». */
export function titlesLine(titles: string[], max = 3): string {
  if (titles.length === 0) return '';
  const shown = titles.slice(0, max);
  const rest = titles.length - shown.length;
  if (rest > 0) return `${shown.join(', ')} y ${rest} más`;
  if (shown.length === 1) return shown[0];
  return `${shown.slice(0, -1).join(', ')} y ${shown[shown.length - 1]}`;
}
