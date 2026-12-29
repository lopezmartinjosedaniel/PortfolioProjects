import { addDays, diffDays, type ISODate } from './dates';
import { inRange, splitMinutes, type HistoryRecord } from './stats';

/**
 * «Tu año en casa» (0.68, aprobado en el lienzo, tablero 19): el resumen del año del hogar en
 * tarjetas para pasar y compartir.
 */
export type YearReview = {
  year: number;
  count: number;
  minutes: number;
  /** Minutos al día de media, desde el 1 de enero (o el primer día con algo) hasta `to`. */
  perDay: number;
  topTasks: { title: string; count: number }[];
  bestStreak: { days: number; from: ISODate; to: ISODate } | null;
  shares: Map<string, number>;
  jointMinutes: number;
  topRoom: { name: string; share: number } | null;
};

export function yearReview(
  all: HistoryRecord[],
  year: number,
  memberIds: string[],
  today: ISODate,
): YearReview {
  const from = `${year}-01-01`;
  const end = `${year}-12-31`;
  const to = today < end ? today : end;
  const records = inRange(all, from, to);
  const minutes = records.reduce((s, r) => s + r.minutes, 0);
  const first = records.reduce<ISODate | null>(
    (m, r) => (m === null || r.doneOn < m ? r.doneOn : m),
    null,
  );
  const span = first ? diffDays(first, to) + 1 : 1;
  const byTask = new Map<string, number>();
  for (const r of records) byTask.set(r.title, (byTask.get(r.title) ?? 0) + 1);
  const topTasks = [...byTask.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 2)
    .map(([title, count]) => ({ title, count }));
  const byRoom = new Map<string, number>();
  for (const r of records) byRoom.set(r.roomName, (byRoom.get(r.roomName) ?? 0) + r.minutes);
  const room = [...byRoom.entries()].sort((a, b) => b[1] - a[1])[0];
  const split = splitMinutes(records, memberIds);
  return {
    year,
    count: records.length,
    minutes,
    perDay: Math.round(minutes / span),
    topTasks,
    bestStreak: longestRun(new Set(records.map((r) => r.doneOn))),
    shares: split.share,
    jointMinutes: split.joint,
    topRoom: room && minutes > 0 ? { name: room[0], share: room[1] / minutes } : null,
  };
}

/** La racha más larga de días seguidos con algo hecho. */
export function longestRun(days: Set<ISODate>): YearReview['bestStreak'] {
  let best: YearReview['bestStreak'] = null;
  for (const d of [...days].sort()) {
    if (days.has(addDays(d, -1))) continue;
    let end = d;
    while (days.has(addDays(end, 1))) end = addDays(end, 1);
    const len = diffDays(d, end) + 1;
    if (!best || len > best.days) best = { days: len, from: d, to: end };
  }
  return best;
}

/** Año del resumen que se anuncia en Hoy: del 20 de diciembre al 6 de enero; si no, null. */
export function yearReviewDue(today: ISODate): number | null {
  const year = Number(today.slice(0, 4));
  const md = today.slice(5);
  if (md >= '12-20') return year;
  if (md <= '01-06') return year - 1;
  return null;
}

/** Una tarjeta de «Tu año en casa», con su propio par de colores (≥ 4,5:1). */
export type YearCard = {
  key: string;
  bg: string;
  fg: string;
  emoji: string;
  kicker: string;
  big: string;
  text: string;
  footer: string;
  shares?: { name: string; share: number; color: string }[];
};

/** Pares de colores de las tarjetas: probados en `contrast.test.ts`. */
export const YEAR_CARD_COLORS = [
  { bg: '#1F5A41', fg: '#FFFFFF' },
  { bg: '#F2B632', fg: '#1C2321' },
  { bg: '#14281F', fg: '#E8ECEA' },
  { bg: '#B23A0A', fg: '#FFFFFF' },
  { bg: '#E3F1EA', fg: '#1F5A41' },
  { bg: '#3B5BA9', fg: '#FFFFFF' },
  { bg: '#1C2321', fg: '#F2B632' },
] as const;

/** Colores del reparto en la tarjeta (sobre el fondo claro #E3F1EA). */
const SHARE_COLORS = ['#2E7D5B', '#3B5BA9', '#B23A0A', '#7A4BA0'];

export function yearCards(
  r: YearReview,
  ctx: {
    household: string;
    names: Map<string, string>;
    achievements: number;
    dayLabel: (d: ISODate) => string;
    duration: (minutes: number) => string;
  },
): YearCard[] {
  const footer = `${ctx.household} · ${r.year}`;
  const c = (i: number) => YEAR_CARD_COLORS[i];
  const cards: YearCard[] = [
    {
      key: 'intro',
      ...c(0),
      emoji: '🏡',
      kicker: ctx.household,
      big: `Vuestro ${r.year}`,
      text:
        r.count === 0
          ? 'Este año aún no hay nada apuntado. ¡El año que viene saldrá lleno!'
          : `${r.count.toLocaleString('es-ES')} tareas hechas por la casa, en unas pocas tarjetas.`,
      footer,
    },
  ];
  if (r.count === 0) return cards;
  const hours = r.minutes / 60;
  cards.push({
    key: 'time',
    ...c(1),
    emoji: '⏱️',
    kicker: 'Tiempo en casa',
    big: ctx.duration(r.minutes),
    text:
      hours >= 24
        ? `${r.perDay} minutos al día de media. Equivale a ${Math.round(hours / 24)} días seguidos sin parar.`
        : `${r.perDay} minutos al día de media.`,
    footer,
  });
  const [top, second] = r.topTasks;
  if (top) {
    cards.push({
      key: 'star',
      ...c(2),
      emoji: '⭐',
      kicker: 'Tarea estrella',
      big: `${top.count} ${top.count === 1 ? 'vez' : 'veces'}`,
      text: `«${top.title}».${second ? ` La segunda: «${second.title}» (${second.count}).` : ''}`,
      footer,
    });
  }
  if (r.bestStreak && r.bestStreak.days > 1) {
    cards.push({
      key: 'streak',
      ...c(3),
      emoji: '🔥',
      kicker: 'Mejor racha',
      big: `${r.bestStreak.days} días`,
      text: `Del ${ctx.dayLabel(r.bestStreak.from)} al ${ctx.dayLabel(r.bestStreak.to)}, algo hecho cada día.`,
      footer,
    });
  }
  const shares = [...r.shares].filter(([id]) => ctx.names.has(id));
  if (shares.length > 1) {
    const values = shares.map(([, s]) => s);
    const gap = Math.max(...values) - Math.min(...values);
    cards.push({
      key: 'split',
      ...c(4),
      emoji: '🤝',
      kicker: 'Reparto del año',
      big: gap <= 0.1 ? 'Muy parejo' : gap <= 0.25 ? 'Bastante parejo' : 'Hay que equilibrar',
      text:
        r.jointMinutes > 0
          ? `Y ${ctx.duration(r.jointMinutes)} haciendo cosas en común.`
          : 'Este año, cada persona por su lado.',
      footer,
      shares: shares.map(([id, share], i) => ({
        name: ctx.names.get(id)!,
        share,
        color: SHARE_COLORS[i % SHARE_COLORS.length],
      })),
    });
  }
  if (r.topRoom) {
    cards.push({
      key: 'room',
      ...c(5),
      emoji: '🧽',
      kicker: 'La habitación que más lleva',
      big: r.topRoom.name,
      text: `El ${Math.round(r.topRoom.share * 100)} % del tiempo del año.`,
      footer,
    });
  }
  cards.push({
    key: 'end',
    ...c(6),
    emoji: '🏆',
    kicker: ctx.achievements === 1 ? '1 logro del hogar' : `${ctx.achievements} logros del hogar`,
    big: '¡Bien hecho!',
    text: 'Comparte vuestro año o vuelve a Estadísticas para ver el detalle.',
    footer,
  });
  return cards;
}
