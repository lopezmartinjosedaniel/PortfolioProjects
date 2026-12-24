import { parseReminderMode, planReminders, type ReminderTask } from '../reminders';

// Lunes 7 de diciembre de 2026, 08:00 hora local.
const TODAY = '2026-12-07';
const NOW = new Date(2026, 11, 7, 8, 0);

const task = (over: Partial<ReminderTask> & { id: string }): ReminderTask => ({
  title: over.id,
  roomName: 'Cocina',
  due: TODAY,
  timeMinutes: null,
  minutes: 10,
  ...over,
});

const TASKS = [
  task({ id: 'platos', title: 'Fregar los platos', due: '2026-12-06', minutes: 15 }),
  task({ id: 'basura', title: 'Sacar la basura', minutes: 5 }),
  task({ id: 'regar', title: 'Regar las plantas' }),
  task({ id: 'planchar', title: 'Planchar', timeMinutes: 18 * 60 + 30, minutes: 20 }),
];

const plan = (mode: 'each' | 'digest' | 'both', digestMinutes: number | null = null) =>
  planReminders({
    today: TODAY,
    now: NOW,
    tasks: TASKS,
    routines: [],
    defaultMinutes: 9 * 60,
    days: 1,
    mode,
    digestMinutes,
  });

describe('cómo avisa (0.73)', () => {
  it('una a una: las que coinciden van en un solo aviso; la de hora propia, aparte', () => {
    const out = plan('each');
    expect(out.map((r) => r.id)).toEqual(['g:2026-12-07:540', 't:planchar:2026-12-07']);
    expect(out[0]).toMatchObject({
      kind: 'group',
      title: '3 tareas para las 9:00',
      body: 'Fregar los platos · Sacar la basura · Regar las plantas',
    });
  });

  it('una sola a esa hora sigue siendo su aviso de siempre, con «Hecha»', () => {
    const out = planReminders({
      today: TODAY,
      now: NOW,
      tasks: [task({ id: 'basura' })],
      routines: [],
      defaultMinutes: 9 * 60,
      days: 1,
    });
    expect(out.map((r) => r.kind)).toEqual(['task']);
  });

  it('resumen por la mañana: un aviso con lo de hoy y solo avisan sueltas las de hora propia', () => {
    const out = plan('digest', 8 * 60 + 30);
    expect(out.map((r) => r.id)).toEqual(['d:2026-12-07', 't:planchar:2026-12-07']);
    expect(out[0]).toMatchObject({
      kind: 'digest',
      title: 'Hoy tienes 4 tareas · unos 50 min',
      body: 'Empieza por «Fregar los platos» (vencida ayer).',
    });
    expect(out[0].at).toEqual(new Date(2026, 11, 7, 8, 30));
  });

  it('las dos cosas: resumen y cada tarea', () => {
    expect(plan('both', 8 * 60 + 30).map((r) => r.kind)).toEqual(['digest', 'group', 'task']);
  });

  it('sin hora del resumen usa la de por defecto; si ya pasó o no hay nada, no avisa', () => {
    expect(plan('digest')[0].at).toEqual(new Date(2026, 11, 7, 9, 0));
    expect(plan('digest', 7 * 60).map((r) => r.kind)).toEqual(['task']);
    expect(
      planReminders({
        today: TODAY,
        now: NOW,
        tasks: [task({ id: 'mañana', due: '2026-12-08' })],
        routines: [],
        defaultMinutes: 9 * 60,
        days: 1,
        mode: 'digest',
      }),
    ).toEqual([]);
  });

  it('más de 6 a la vez se resumen', () => {
    const many = Array.from({ length: 8 }, (_, i) => task({ id: `t${i}` }));
    const out = planReminders({
      today: TODAY,
      now: NOW,
      tasks: many,
      routines: [],
      defaultMinutes: 9 * 60,
      days: 1,
    });
    expect(out[0].body).toBe('t0 · t1 · t2 · t3 · t4 · y 3 más');
  });

  it('lee el ajuste guardado', () => {
    expect(parseReminderMode(null)).toBe('each');
    expect(parseReminderMode('digest')).toBe('digest');
    expect(parseReminderMode('both')).toBe('both');
    expect(parseReminderMode('raro')).toBe('each');
  });
});
