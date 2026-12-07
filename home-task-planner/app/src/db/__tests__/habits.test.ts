import Database from 'better-sqlite3';

import {
  clearTimer,
  createRoutine,
  deleteRoutine,
  getActiveTimer,
  getTaskReminder,
  pauseTimer,
  resumeTimer,
  routineTaskIds,
  setDefaultReminder,
  setTaskReminder,
  startTimer,
  updateRoutine,
} from '../habitsRepo';
import { MIGRATIONS, migrate } from '../migrations';
import {
  doneOnQuery,
  lastDoneQuery,
  remindersQuery,
  roomsQuery,
  routinesQuery,
  routineTasksQuery,
  tasksQuery,
} from '../queries';
import {
  completeTask,
  createHousehold,
  deleteTask,
  getMe,
  undoCompletion,
  updateTask,
} from '../repo';
import { buildRoutineViews, buildTaskViews } from '../views';
import { subscribeTimer } from '../timerStore';
import { WEEKDAYS_MASK } from '@/domain/time';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const NOW = new Date('2026-12-07T10:00:00Z');
const TODAY = '2026-12-07'; // lunes

function setup() {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: TODAY,
    now: NOW,
  });
  const me = getMe(db)!;
  const byTitle = (title: string) =>
    tasksQuery(db)
      .all()
      .find((t) => t.title === title)!;
  return { db, householdId, me, byTitle };
}

function routineViews(db: ReturnType<typeof createTestDb>, today = TODAY) {
  const views = buildTaskViews({
    tasks: tasksQuery(db).all(),
    rooms: roomsQuery(db).all(),
    lastDone: lastDoneQuery(db).all(),
    doneToday: doneOnQuery(db, today).all(),
    today,
  });
  return buildRoutineViews(routinesQuery(db).all(), routineTasksQuery(db).all(), views, today);
}

describe('migraciones', () => {
  it('actualiza una base de datos de la fase 1 sin perder datos', () => {
    const sqlite = new Database(':memory:');
    let version = 0;
    const runner = {
      exec: (s: string) => sqlite.exec(s),
      getUserVersion: () => version,
      setUserVersion: (v: number) => void (version = v),
      transaction: (fn: () => void) => sqlite.transaction(fn)(),
    };
    for (const s of MIGRATIONS[0]) sqlite.exec(s);
    version = 1;
    sqlite.exec(
      `INSERT INTO households VALUES ('h', 'Casa', 'x', 'x', NULL, NULL);
       INSERT INTO members (id, household_id, name, color, is_me, created_at, updated_at)
         VALUES ('m', 'h', 'Ana', '#000', 1, 'x', 'x');`,
    );
    expect(migrate(runner)).toBe(MIGRATIONS.length);
    const row = sqlite.prepare('SELECT name, default_reminder_minutes AS d FROM members').get();
    expect(row).toEqual({ name: 'Ana', d: null });
  });
});

describe('avisos', () => {
  it('fija, cambia y quita la hora de aviso de una tarea', () => {
    const { db, me, byTitle } = setup();
    const taskId = byTitle('Fregar los platos').id;
    setTaskReminder(db, { taskId, memberId: me.id, minutes: 21 * 60, now: NOW });
    setTaskReminder(db, { taskId, memberId: me.id, minutes: 22 * 60, now: NOW });
    expect(remindersQuery(db).all()).toHaveLength(1);
    expect(getTaskReminder(db, taskId, me.id)?.timeMinutes).toBe(22 * 60);

    setTaskReminder(db, { taskId, memberId: me.id, minutes: null, now: NOW });
    expect(getTaskReminder(db, taskId, me.id)).toBeNull();
    expect(remindersQuery(db).all()).toHaveLength(0);
  });

  it('rechaza horas no válidas', () => {
    const { db, me, byTitle } = setup();
    const taskId = byTitle('Fregar los platos').id;
    expect(() => setTaskReminder(db, { taskId, memberId: me.id, minutes: 1440, now: NOW })).toThrow(
      RangeError,
    );
    expect(() => setDefaultReminder(db, me.id, -1, NOW)).toThrow(RangeError);
  });

  it('guarda la hora por defecto de la persona', () => {
    const { db, me } = setup();
    setDefaultReminder(db, me.id, 9 * 60, NOW);
    expect(getMe(db)?.defaultReminderMinutes).toBe(540);
    setDefaultReminder(db, me.id, null, NOW);
    expect(getMe(db)?.defaultReminderMinutes).toBeNull();
  });
});

describe('rutinas', () => {
  it('crea una rutina con tareas en orden y la muestra con lo que toca hoy', () => {
    const { db, householdId, me, byTitle } = setup();
    const platos = byTitle('Fregar los platos').id;
    const encimera = byTitle('Limpiar la encimera').id;
    const id = createRoutine(
      db,
      householdId,
      {
        name: ' Rutina de noche ',
        timeMinutes: 21 * 60,
        daysMask: WEEKDAYS_MASK,
        ownerMemberId: me.id,
        taskIds: [encimera, platos, encimera],
      },
      NOW,
    );
    expect(routineTaskIds(db, id)).toEqual([encimera, platos]);

    completeTask(db, { taskId: platos, memberId: me.id, today: TODAY, now: NOW });
    const [r] = routineViews(db);
    expect(r.name).toBe('Rutina de noche');
    expect(r.activeToday).toBe(true);
    expect(r.pending.map((t) => t.id)).toEqual([encimera]);
    expect(r.doneToday.map((t) => t.id)).toEqual([platos]);

    // Mañana los platos vuelven a tocar (diaria) y la encimera sigue vencida.
    const tomorrow = routineViews(db, '2026-12-08')[0];
    expect(tomorrow.pending.map((t) => t.id)).toEqual([encimera, platos]);
    // El sábado no es uno de sus días.
    expect(routineViews(db, '2026-12-12')[0].activeToday).toBe(false);
  });

  it('edita, reordena, desactiva y borra', () => {
    const { db, householdId, byTitle } = setup();
    const a = byTitle('Fregar los platos').id;
    const b = byTitle('Sacar la basura').id;
    const id = createRoutine(
      db,
      householdId,
      { name: 'Noche', timeMinutes: null, daysMask: 1, ownerMemberId: null, taskIds: [a, b] },
      NOW,
    );
    updateRoutine(db, id, { taskIds: [b, a], enabled: false, name: 'Cena' }, NOW);
    expect(routineTaskIds(db, id)).toEqual([b, a]);
    const [r] = routineViews(db);
    expect(r).toMatchObject({ name: 'Cena', enabled: false, activeToday: false });

    deleteTask(db, a, NOW);
    expect(routineTaskIds(db, id)).toEqual([b]);

    deleteRoutine(db, id, NOW);
    expect(routinesQuery(db).all()).toHaveLength(0);
    expect(routineTasksQuery(db).all()).toHaveLength(0);
  });

  it('valida nombre y días', () => {
    const { db, householdId } = setup();
    const base = { timeMinutes: null, ownerMemberId: null, taskIds: [] };
    expect(() =>
      createRoutine(db, householdId, { ...base, name: ' ', daysMask: 1 }, NOW),
    ).toThrow();
    expect(() => createRoutine(db, householdId, { ...base, name: 'X', daysMask: 0 }, NOW)).toThrow(
      RangeError,
    );
  });
});

describe('temporizador y estimación', () => {
  it('avisa a todas las vistas de cada cambio, también al terminar', () => {
    const { db, me, byTitle } = setup();
    const taskId = byTitle('Fregar los platos').id;
    const seen: (string | null)[] = [];
    const unsubscribe = subscribeTimer(() => {
      const t = getActiveTimer(db);
      seen.push(t ? (t.pausedAt === null ? 'running' : 'paused') : null);
    });
    startTimer(db, { memberId: me.id, taskId, now: NOW });
    pauseTimer(db, NOW);
    resumeTimer(db, NOW);
    clearTimer(db);
    unsubscribe();
    startTimer(db, { memberId: me.id, taskId, now: NOW });
    expect(seen).toEqual(['running', 'paused', 'running', null]);
  });

  it('pausa y reanuda guardando instantes', () => {
    const { db, me, byTitle } = setup();
    const taskId = byTitle('Fregar los platos').id;
    const t0 = NOW.getTime();
    startTimer(db, { memberId: me.id, taskId, now: new Date(t0) });
    pauseTimer(db, new Date(t0 + 60_000));
    pauseTimer(db, new Date(t0 + 70_000)); // ya en pausa: no cambia
    resumeTimer(db, new Date(t0 + 100_000));
    expect(getActiveTimer(db)).toMatchObject({ startedAt: t0, pausedAt: null, pausedMs: 40_000 });

    startTimer(db, { memberId: me.id, taskId, routineId: 'r', now: new Date(t0 + 200_000) });
    expect(getActiveTimer(db)).toMatchObject({ startedAt: t0 + 200_000, routineId: 'r' });
    clearTimer(db);
    expect(getActiveTimer(db)).toBeNull();
  });

  it('las mediciones ajustan la duración estimada; deshacer la recalcula', () => {
    const { db, me, byTitle } = setup();
    const task = byTitle('Fregar los platos');
    expect(task.estMinutes).toBe(10);

    const c1 = completeTask(db, {
      taskId: task.id,
      memberId: me.id,
      today: TODAY,
      now: NOW,
      minutes: 14,
    });
    expect(byTitle('Fregar los platos').estMinutes).toBe(14);

    completeTask(db, {
      taskId: task.id,
      memberId: me.id,
      today: '2026-12-08',
      now: new Date('2026-12-08T10:00:00Z'),
      minutes: 18,
    });
    expect(byTitle('Fregar los platos').estMinutes).toBe(16);

    undoCompletion(db, c1, NOW);
    expect(byTitle('Fregar los platos').estMinutes).toBe(18);

    // Cambiar la intensidad no borra lo medido.
    updateTask(db, task.id, { intensity: 3 }, NOW);
    expect(byTitle('Fregar los platos').estMinutes).toBe(18);
  });

  it('sin minutos se guarda la estimación y no cuenta como medición', () => {
    const { db, me, byTitle } = setup();
    const task = byTitle('Limpiar la encimera');
    completeTask(db, { taskId: task.id, memberId: me.id, today: TODAY, now: NOW });
    expect(byTitle('Limpiar la encimera').estMinutes).toBe(task.estMinutes);
    expect(() =>
      completeTask(db, { taskId: task.id, memberId: me.id, today: TODAY, now: NOW, minutes: 0 }),
    ).toThrow(RangeError);
  });
});
