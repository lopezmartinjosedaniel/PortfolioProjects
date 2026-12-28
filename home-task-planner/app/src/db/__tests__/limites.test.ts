/**
 * Requisitos no funcionales (0.90.4): un hogar en los límites de 03-funcional §10 (6 personas,
 * 200 habitaciones, 3000 tareas, 200 rutinas) con 100.000 registros. Mide Hoy, el widget, el
 * reparto, la carga y cuánto tarda en guardarse una página de la bajada. En el móvil va varias
 * veces más lento que aquí: los límites son holgados y avisan si algo se dispara.
 */
import { groupToday, TODAY_SORTS } from '../todaySort';
import { weekPlanData } from '../plan';
import { doneOnQuery, lastDoneQuery, roomsQuery, tasksQuery } from '../queries';
import { createHousehold } from '../repo';
import { currentLoads } from '../sharing';
import { buildTaskViews } from '../views';
import { widgetData } from '../widgetData';
import { applyRemote } from '@/sync/engine';
import { createTestDb } from '@/test/testDb';
import type { Db } from '../types';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const TODAY = '2026-12-28';
type Raw = {
  prepare: (s: string) => {
    run: (...a: unknown[]) => unknown;
    all: (...a: unknown[]) => unknown[];
  };
  transaction: (fn: () => void) => () => void;
};
const rawOf = (db: Db) => (db as unknown as { $client: Raw }).$client;

function seed() {
  const db = createTestDb();
  createHousehold(db, {
    name: 'Casa',
    myName: 'P1',
    roomTypes: ['cocina'],
    today: '2024-01-01',
    now: new Date('2024-01-01T10:00:00Z'),
  });
  const raw = rawOf(db);
  const h = (raw.prepare('select id from households').all()[0] as { id: string }).id;
  const me = (raw.prepare('select id from members').all()[0] as { id: string }).id;
  const at = '2024-01-01T10:00:00.000Z';
  const people = [me, 'p2', 'p3', 'p4', 'p5', 'p6'];
  raw.transaction(() => {
    raw.prepare('delete from tasks').run();
    for (const p of people.slice(1))
      raw
        .prepare(
          `insert into members (id, household_id, name, color, is_me, created_at, updated_at) values (?, ?, ?, '#3B5BA9', 0, ?, ?)`,
        )
        .run(p, h, p, at, at);
    const room = raw.prepare(
      `insert into rooms (id, household_id, name, type, sort_order, created_at, updated_at) values (?, ?, ?, 'otra', ?, ?, ?)`,
    );
    for (let i = 1; i < 200; i++) room.run(`r${i}`, h, `Habitación ${i}`, i, at, at);
    const task = raw.prepare(
      `insert into tasks (id, household_id, room_id, title, frequency_days, intensity, mode, est_minutes, start_date, assigned_member_id, created_at, updated_at) values (?, ?, ?, ?, ?, ?, 'rotating', ?, '2024-01-01', ?, ?, ?)`,
    );
    for (let i = 0; i < 3000; i++)
      task.run(
        `t${i}`,
        h,
        `r${1 + (i % 199)}`,
        `Tarea ${i}`,
        1 + (i % 30),
        1 + (i % 3),
        5 + (i % 40),
        people[i % 6],
        at,
        at,
      );
    const routine = raw.prepare(
      `insert into routines (id, household_id, name, time_minutes, days_mask, enabled, created_at, updated_at) values (?, ?, ?, 480, 127, 1, ?, ?)`,
    );
    for (let i = 0; i < 200; i++) routine.run(`u${i}`, h, `Rutina ${i}`, at, at);
    const c = raw.prepare(
      `insert into completions (id, household_id, task_id, done_on, completed_at, minutes, timed, is_joint, created_at, updated_at) values (?, ?, ?, ?, ?, 10, 0, 0, ?, ?)`,
    );
    const cm = raw.prepare(
      'insert into completion_members (completion_id, member_id) values (?, ?)',
    );
    const base = Date.UTC(2024, 0, 1);
    for (let i = 0; i < 100_000; i++) {
      const day = new Date(base + (i % 1090) * 86_400_000).toISOString().slice(0, 10);
      c.run(`c${i}`, h, `t${i % 3000}`, day, `${day}T10:00:00.000Z`, at, at);
      cm.run(`c${i}`, people[i % 6]);
    }
  })();
  return { db, h };
}

function time(fn: () => unknown): number {
  let best = Infinity;
  for (let i = 0; i < 3; i++) {
    const t = performance.now();
    fn();
    best = Math.min(best, performance.now() - t);
  }
  return best;
}

describe('hogar en los límites (requisitos no funcionales)', () => {
  const { db, h } = seed();
  const times: Record<string, number> = {};
  afterAll(() => {
    const lines = Object.entries(times).map(([k, v]) => `  ${k.padEnd(40)} ${v.toFixed(1)} ms`);
    process.stdout.write(`\nHogar en los límites\n${lines.join('\n')}\n`);
  });

  it('mide', () => {
    const views = () =>
      buildTaskViews({
        tasks: tasksQuery(db).all(),
        rooms: roomsQuery(db).all(),
        lastDone: lastDoneQuery(db).all(),
        doneToday: doneOnQuery(db, TODAY).all(),
        today: TODAY,
      });
    times['Hoy: leer y calcular 3000 tareas'] = time(views);
    const v = views();
    const overdue = v.filter((t) => t.due < TODAY);
    const today = v.filter((t) => t.due === TODAY);
    for (const s of TODAY_SORTS)
      times[`Hoy: ordenar por ${s.label}`] = time(() =>
        groupToday(overdue, today, s.value, [], 600),
      );
    times['widget'] = time(() => widgetData(db, TODAY));
    times['reparto de la semana'] = time(() => weekPlanData(db, TODAY));
    times['carga de cada persona'] = time(() => currentLoads(db, TODAY));
    const page = Array.from({ length: 2000 }, (_, i) => ({
      table: 'completions',
      row: {
        id: `n${i}`,
        household_id: h,
        task_id: `t${i}`,
        done_on: TODAY,
        completed_at: `${TODAY}T10:00:00.000Z`,
        minutes: 10,
        timed: 0,
        is_joint: 0,
        created_at: `${TODAY}T10:00:00.000Z`,
        updated_at: `${TODAY}T10:00:00.000Z`,
        deleted_at: null,
      },
    }));
    times['guardar una página de 2000 filas'] = time(() => applyRemote(db, page, null));

    // Aquí va unas 5–10 veces más rápido que en un móvil normal: los límites dejan margen para
    // que Hoy salga al momento (§10, «Hoy visible al abrir») y unirse no tarde minutos.
    expect(times['Hoy: leer y calcular 3000 tareas']).toBeLessThan(800);
    for (const s of TODAY_SORTS) expect(times[`Hoy: ordenar por ${s.label}`]).toBeLessThan(100);
    expect(times['widget']).toBeLessThan(800);
    expect(times['reparto de la semana']).toBeLessThan(2000);
    expect(times['carga de cada persona']).toBeLessThan(300);
    expect(times['guardar una página de 2000 filas']).toBeLessThan(300);
  });

  it('las 3000 tareas salen en Hoy o más adelante, y agrupadas por habitación caben las 200', () => {
    const v = buildTaskViews({
      tasks: tasksQuery(db).all(),
      rooms: roomsQuery(db).all(),
      lastDone: lastDoneQuery(db).all(),
      doneToday: doneOnQuery(db, TODAY).all(),
      today: TODAY,
    });
    expect(v).toHaveLength(3000);
    const pending = v.filter((t) => t.due <= TODAY);
    const groups = groupToday(
      pending.filter((t) => t.due < TODAY),
      pending.filter((t) => t.due === TODAY),
      'room',
    );
    expect(groups.length).toBeLessThanOrEqual(200);
    expect(groups.reduce((n, g) => n + g.items.length, 0)).toBe(pending.length);
  });
});
