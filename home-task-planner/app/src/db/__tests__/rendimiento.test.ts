/**
 * Rendimiento con mucho historial (D8): un hogar de dos personas, todas las habitaciones y
 * tres años de registros. Mide lo que leen las pantallas y el widget. En el móvil, SQLite y JS
 * van varias veces más lentos que aquí, así que los límites son holgados: avisan si algo vuelve a
 * recorrer todo el historial sin necesidad.
 */
import { addDays } from '@/domain/dates';
import { inRange, onTimeRate, streak, weeklyEvolution } from '@/domain/stats';
import { heatCells, insights, periodRange, statsHistoryFrom } from '@/domain/statsPanel';
import { longestRun, yearReview } from '@/domain/yearReview';
import { achievementsData } from '../achievementsData';
import { weekPlanData } from '../plan';
import { doneDaysQuery, doneOnQuery, historyQuery, lastDoneQuery, tasksQuery } from '../queries';
import { createHousehold } from '../repo';
import { members } from '../schema';
import { currentLoads, lastDoneBy, lastDoneByAll } from '../sharing';
import { groupHistory } from '../views';
import { widgetData } from '../widgetData';
import { createTestDb } from '@/test/testDb';
import type { Db } from '../types';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const TODAY = '2026-12-20';
const START = '2023-12-21';
const NOW = new Date('2026-12-20T10:00:00Z');

type Raw = {
  prepare: (s: string) => {
    run: (...a: unknown[]) => unknown;
    all: (...a: unknown[]) => unknown[];
  };
  transaction: (fn: () => void) => () => void;
};

function rawOf(db: Db): Raw {
  return (db as unknown as { $client: Raw }).$client;
}

function seed(): { db: Db; count: number } {
  const db = createTestDb();
  createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina', 'bano', 'salon', 'dormitorio', 'dormitorio', 'lavadero', 'terraza'],
    today: START,
    now: new Date(`${START}T10:00:00Z`),
  });
  const raw = rawOf(db);
  const household = (raw.prepare('select id from households').all()[0] as { id: string }).id;
  const ana = (raw.prepare('select id from members').all()[0] as { id: string }).id;
  const luis = 'luis';
  raw
    .prepare(
      `insert into members (id, household_id, name, color, is_me, created_at, updated_at)
       values (?, ?, 'Luis', '#3B5BA9', 0, ?, ?)`,
    )
    .run(luis, household, NOW.toISOString(), NOW.toISOString());
  const taskRows = raw.prepare('select id, frequency_days as f from tasks').all() as {
    id: string;
    f: number;
  }[];
  const insertC = raw.prepare(
    `insert into completions (id, household_id, task_id, done_on, completed_at, minutes, timed,
       is_joint, created_at, updated_at) values (?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
  );
  const insertM = raw.prepare(
    'insert into completion_members (completion_id, member_id) values (?, ?)',
  );
  let count = 0;
  raw.transaction(() => {
    taskRows.forEach((t, i) => {
      // Cada tarea a su frecuencia, a veces un día tarde; algunas veces, entre los dos.
      let n = 0;
      for (let d = START; d <= TODAY; n++) {
        const id = `c${count++}`;
        const joint = (i + n) % 7 === 0;
        const at = `${d}T18:00:00.000Z`;
        insertC.run(id, household, t.id, d, at, 5 + ((i + n) % 30), joint ? 1 : 0, at, at);
        insertM.run(id, (i + n) % 2 === 0 ? ana : luis);
        if (joint) insertM.run(id, (i + n) % 2 === 0 ? luis : ana);
        d = addDays(d, Math.max(1, t.f) + (n % 5 === 0 ? 1 : 0));
      }
    });
  })();
  return { db, count };
}

/** Mejor de tres medidas, en milisegundos. */
function time(fn: () => unknown): number {
  let best = Infinity;
  for (let i = 0; i < 3; i++) {
    const t = performance.now();
    fn();
    best = Math.min(best, performance.now() - t);
  }
  return best;
}

describe('rendimiento con tres años de historial (D8)', () => {
  const { db, count } = seed();
  const memberIds = db
    .select()
    .from(members)
    .all()
    .map((m) => m.id);
  const plans = tasksQuery(db)
    .all()
    .map((t) => ({ taskId: t.id, startDate: t.startDate, frequencyDays: t.frequencyDays }));
  const maxFrequency = plans.reduce((m, p) => Math.max(m, p.frequencyDays), 1);
  const times: Record<string, number> = {};

  afterAll(() => {
    const lines = Object.entries(times).map(([k, v]) => `  ${k.padEnd(36)} ${v.toFixed(1)} ms`);
    process.stdout.write(`\n${count} registros, ${plans.length} tareas\n${lines.join('\n')}\n`);
  });

  it('tiene un historial grande de verdad', () => {
    expect(count).toBeGreaterThan(6000);
  });

  it('busca los registros por día con índice', () => {
    for (const q of [doneOnQuery(db, TODAY), historyQuery(db, '2026-11-01', TODAY)]) {
      const { sql, params } = q.toSQL();
      const plan = rawOf(db)
        .prepare(`explain query plan ${sql}`)
        .all(...params)
        .map((r) => (r as { detail: string }).detail);
      expect(plan[0]).toContain('idx_completions_day');
    }
  });

  it('Hoy y el widget', () => {
    times['lastDoneQuery'] = time(() => lastDoneQuery(db).all());
    times['doneOnQuery (hoy)'] = time(() => doneOnQuery(db, TODAY).all());
    times['widgetData'] = time(() => widgetData(db, TODAY));
    expect(times['widgetData']).toBeLessThan(150);
  });

  it('Calendario, Resumen y Registro', () => {
    times['historial de un mes'] = time(() =>
      groupHistory(historyQuery(db, addDays(TODAY, -41), TODAY).all()),
    );
    expect(times['historial de un mes']).toBeLessThan(100);
  });

  it('Estadísticas lee solo el tramo que necesita y da lo mismo que con todo', () => {
    const full = groupHistory(historyQuery(db, '0000-01-01', TODAY).all());
    const fullDays = new Set(full.map((r) => r.doneOn));
    for (const period of ['week', 'month', 'year'] as const) {
      const range = periodRange(period, TODAY);
      const from = statsHistoryFrom(range, TODAY, maxFrequency);
      const part = groupHistory(historyQuery(db, from, TODAY).all());
      expect(part.length).toBeLessThan(full.length);
      for (const [a, b] of [
        [range.from, TODAY],
        [range.prevFrom, range.prevTo],
      ]) {
        expect(onTimeRate(plans, part, a, b)).toBe(onTimeRate(plans, full, a, b));
      }
      expect(weeklyEvolution(part, memberIds, TODAY, 8)).toEqual(
        weeklyEvolution(full, memberIds, TODAY, 8),
      );
      expect(heatCells(part, range.from, TODAY)).toEqual(heatCells(full, range.from, TODAY));
    }
    const days = new Set(
      doneDaysQuery(db)
        .all()
        .map((r) => r.doneOn),
    );
    expect(streak(days, TODAY)).toBe(streak(fullDays, TODAY));
    expect(longestRun(days)).toEqual(longestRun(fullDays));

    const range = periodRange('year', TODAY);
    let all: ReturnType<typeof groupHistory> = [];
    times['Estadísticas: historial (año)'] = time(() => {
      all = groupHistory(
        historyQuery(db, statsHistoryFrom(range, TODAY, maxFrequency), TODAY).all(),
      );
    });
    times['Estadísticas: días con algo hecho'] = time(() => doneDaysQuery(db).all());
    times['Estadísticas: cálculos (año)'] = time(() => {
      const current = inRange(all, range.from, TODAY);
      const previous = inRange(all, range.prevFrom, range.prevTo);
      onTimeRate(plans, all, range.from, TODAY);
      onTimeRate(plans, all, range.prevFrom, range.prevTo);
      streak(days, TODAY);
      longestRun(days);
      weeklyEvolution(all, memberIds, TODAY, 8);
      heatCells(all, range.from, TODAY);
      insights(current, previous, true);
    });
    times['carga de 14 días'] = time(() => currentLoads(db, TODAY));
    expect(
      times['Estadísticas: historial (año)'] + times['Estadísticas: cálculos (año)'],
    ).toBeLessThan(1000);
  });

  it('el reparto lee quién hizo cada tarea en una consulta y da lo mismo', () => {
    const all = lastDoneByAll(db);
    for (const p of plans) expect(all.get(p.taskId) ?? new Map()).toEqual(lastDoneBy(db, p.taskId));
  });

  it('Tu año, logros y reparto de la semana', () => {
    times['Tu año'] = time(() =>
      yearReview(
        groupHistory(historyQuery(db, '2026-01-01', '2026-12-31').all()),
        2026,
        memberIds,
        TODAY,
      ),
    );
    // Sin caché (otro día cada vez) y con caché (lo que piden a la vez Hoy, logros y widget).
    // Desde mañana: el de hoy ya está en la caché (lo pidió el widget) y daría 0 ms.
    let shift = 1;
    times['logros (calcular)'] = time(() => achievementsData(db, addDays(TODAY, shift++)));
    achievementsData(db, TODAY);
    times['logros (repetido, caché)'] = time(() => achievementsData(db, TODAY));
    times['weekPlanData'] = time(() => weekPlanData(db, TODAY));
    expect(times['logros (calcular)']).toBeLessThan(1000);
    expect(times['logros (repetido, caché)']).toBeLessThan(5);
    expect(times['weekPlanData']).toBeLessThan(500);
  });
});
