import type { ISODate } from './dates';
import {
  formatEuros,
  monthBalances,
  monthLabel,
  settleUp,
  shiftMonth,
  type Balance,
  type Purchase,
  type Shares,
  type Transfer,
} from './expenses';
import { inRange, splitMinutes, type HistoryRecord } from './stats';

/** Primer y último día de un mes 'YYYY-MM'. */
export function monthRange(month: string): { from: ISODate; to: ISODate } {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, '0')}` };
}

/** Resumen de un mes (HU6.10): lo hecho, cómo se repartió y lo que más se hizo. */
export type MonthlySummary = {
  month: string;
  done: { count: number; minutes: number };
  /** Lo del mes anterior, para comparar. */
  previous: { count: number; minutes: number };
  /** Días del mes con al menos una tarea hecha. */
  activeDays: number;
  /** Por persona, en el orden dado; las conjuntas cuentan enteras para cada una. */
  people: { id: string; count: number; minutes: number; alone: number; share: number }[];
  joint: { count: number; minutes: number };
  /** Las 3 habitaciones con más minutos. */
  topRooms: { name: string; minutes: number }[];
  /** Las 3 tareas hechas más veces (al menos 2). */
  topTasks: { title: string; count: number }[];
};

export function monthlySummary(
  records: HistoryRecord[],
  memberIds: string[],
  month: string,
): MonthlySummary {
  const { from, to } = monthRange(month);
  const prev = monthRange(shiftMonth(month, -1));
  const rs = inRange(records, from, to);
  const before = inRange(records, prev.from, prev.to);
  const sum = (xs: HistoryRecord[]) => xs.reduce((s, r) => s + r.minutes, 0);
  const split = splitMinutes(rs, memberIds);

  const rooms = new Map<string, number>();
  const tasks = new Map<string, { title: string; count: number; minutes: number }>();
  for (const r of rs) {
    rooms.set(r.roomName, (rooms.get(r.roomName) ?? 0) + r.minutes);
    const t = tasks.get(r.taskId) ?? { title: r.title, count: 0, minutes: 0 };
    t.count += 1;
    t.minutes += r.minutes;
    tasks.set(r.taskId, t);
  }

  return {
    month,
    done: { count: rs.length, minutes: sum(rs) },
    previous: { count: before.length, minutes: sum(before) },
    activeDays: new Set(rs.map((r) => r.doneOn)).size,
    people: memberIds.map((id) => ({
      id,
      count: rs.filter((r) => r.memberIds.includes(id)).length,
      minutes: split.perMember.get(id) ?? 0,
      alone: split.individual.get(id) ?? 0,
      share: split.share.get(id) ?? 0,
    })),
    joint: { count: rs.filter((r) => r.isJoint).length, minutes: split.joint },
    topRooms: [...rooms]
      .map(([name, minutes]) => ({ name, minutes }))
      .filter((x) => x.minutes > 0)
      .sort((a, b) => b.minutes - a.minutes || a.name.localeCompare(b.name))
      .slice(0, 3),
    topTasks: [...tasks.values()]
      .filter((t) => t.count >= 2)
      .sort((a, b) => b.count - a.count || b.minutes - a.minutes || a.title.localeCompare(b.title))
      .slice(0, 3)
      .map(({ title, count }) => ({ title, count })),
  };
}

/** Los gastos del mes, para el resumen. */
export type MonthlyMoney = {
  /** Suma de compras con coste y gastos apuntados (sin los pagos entre personas). */
  total: number;
  count: number;
  /** Compras del mes aún sin coste. */
  missing: number;
  balances: Balance[];
  transfers: Transfer[];
};

export function monthlyMoney(
  items: Purchase[],
  memberIds: string[],
  shares: Shares | null,
): MonthlyMoney {
  const spent = items.filter((p) => !p.toMemberId && p.costCents !== null && p.costCents > 0);
  const balances = monthBalances(items, memberIds, shares);
  return {
    total: spent.reduce((s, p) => s + (p.costCents ?? 0), 0),
    count: spent.length,
    missing: items.filter((p) => !p.toMemberId && p.costCents === null).length,
    balances,
    transfers: settleUp(balances),
  };
}

/** 95 → «1 h 35 min»; 40 → «40 min»; 120 → «2 h». */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

const tareas = (n: number) => `${n} ${n === 1 ? 'tarea' : 'tareas'}`;
const veces = (n: number) => `${n} ${n === 1 ? 'vez' : 'veces'}`;

/**
 * Texto para compartir el resumen del mes (por WhatsApp, correo…). Sin gastos si `money` es
 * null. `partial` indica que el mes aún no ha terminado.
 */
export function monthlyShareText(
  s: MonthlySummary,
  names: Map<string, string>,
  money: MonthlyMoney | null,
  opts: { household?: string | null; partial?: boolean } = {},
): string {
  const name = (id: string) => names.get(id) ?? 'Alguien';
  const label = monthLabel(s.month);
  const lines: string[] = [];
  const where = opts.household ? `«${opts.household}» · ` : '';
  lines.push(`${where}Resumen de ${label}${opts.partial ? ' (hasta hoy)' : ''}`);
  lines.push('');

  if (s.done.count === 0) {
    lines.push('No se ha apuntado ninguna tarea hecha.');
  } else {
    lines.push(
      `✅ ${tareas(s.done.count)} hechas · ${formatDuration(s.done.minutes)} en ${s.activeDays} ${s.activeDays === 1 ? 'día' : 'días'}`,
    );
    if (s.previous.minutes > 0) {
      const diff = s.done.minutes - s.previous.minutes;
      const prevLabel = monthLabel(shiftMonth(s.month, -1)).replace(/ de \d+$/, '');
      lines.push(
        diff === 0
          ? `   Igual que en ${prevLabel}`
          : `   ${diff > 0 ? '+' : '−'}${formatDuration(Math.abs(diff))} que en ${prevLabel}`,
      );
    }
    if (s.people.length > 1) {
      lines.push('');
      lines.push('👥 Reparto');
      for (const p of s.people) {
        lines.push(
          `• ${name(p.id)}: ${formatDuration(p.minutes)} (${Math.round(p.share * 100)} %), ${tareas(p.count)}`,
        );
      }
      if (s.joint.count > 0) {
        lines.push(`• En común: ${formatDuration(s.joint.minutes)}, ${tareas(s.joint.count)}`);
      }
    }
    if (s.topRooms.length > 0) {
      lines.push('');
      lines.push(
        `🏠 Donde más tiempo: ${s.topRooms.map((r) => `${r.name} (${formatDuration(r.minutes)})`).join(', ')}`,
      );
    }
    if (s.topTasks.length > 0) {
      lines.push(
        `🔁 Lo más repetido: ${s.topTasks.map((t) => `${t.title} (${veces(t.count)})`).join(', ')}`,
      );
    }
  }

  if (money && (money.total > 0 || money.transfers.length > 0)) {
    lines.push('');
    lines.push(
      `💶 Gastos: ${formatEuros(money.total)} en ${money.count} ${money.count === 1 ? 'gasto' : 'gastos'}`,
    );
    if (money.balances.length > 1) {
      lines.push(
        '• Pagó ' +
          money.balances.map((b) => `${name(b.memberId)} ${formatEuros(b.paid)}`).join(' · '),
      );
      if (money.transfers.length === 0) {
        lines.push('• Estáis en paz');
      } else {
        for (const t of money.transfers) {
          lines.push(
            `• Para quedar en paz: ${name(t.from)} paga ${formatEuros(t.cents)} a ${name(t.to)}`,
          );
        }
      }
    }
    if (money.missing > 0) {
      lines.push(
        `   (${money.missing === 1 ? 'falta el coste de 1 compra' : `falta el coste de ${money.missing} compras`})`,
      );
    }
  }

  lines.push('');
  lines.push('Hecho con Hogarín');
  return lines.join('\n');
}
