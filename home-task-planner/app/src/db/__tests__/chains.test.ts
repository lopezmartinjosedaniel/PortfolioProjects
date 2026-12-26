import { lastDoneQuery, doneOnQuery, roomsQuery, tasksQuery } from '../queries';
import {
  completeTask,
  createHousehold,
  createTask,
  deleteTask,
  getMe,
  undoCompletion,
  updateTask,
} from '../repo';
import { buildTaskViews, todayLists } from '../views';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const NOW = new Date('2026-12-07T10:00:00Z');
const TODAY = '2026-12-07';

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
  const roomId = roomsQuery(db).all()[0].id;
  const base = { householdId, roomId, intensity: 1 as const, today: TODAY, now: NOW };
  const wash = createTask(db, { ...base, title: 'Lavadora de color', frequencyDays: 7 });
  const hang = createTask(db, {
    ...base,
    title: 'Recoger tendedero',
    frequencyDays: 1,
    after: { taskId: wash, days: 2 },
  });
  return { db, me, base, wash, hang };
}

function views(db: ReturnType<typeof createTestDb>, today = TODAY) {
  return buildTaskViews({
    tasks: tasksQuery(db).all(),
    rooms: roomsQuery(db).all(),
    lastDone: lastDoneQuery(db).all(),
    doneToday: doneOnQuery(db, today).all(),
    today,
  });
}
const viewOf = (db: ReturnType<typeof createTestDb>, id: string, today = TODAY) =>
  views(db, today).find((v) => v.id === id)!;

describe('tareas encadenadas', () => {
  it('espera a la anterior y repite a su ritmo', () => {
    const { db, wash, hang } = setup();
    const v = viewOf(db, hang);
    expect(v).toMatchObject({
      afterTaskId: wash,
      afterDays: 2,
      afterTitle: 'Lavadora de color',
      waiting: true,
      status: 'upcoming',
      urgency: 0,
      frequencyDays: 7,
    });
    // La lavadora toca hoy: el tendedero, previsiblemente, dentro de 2 días.
    expect(v.due).toBe('2026-12-09');
    const lists = todayLists(views(db));
    expect([...lists.today, ...lists.overdue].map((t) => t.id)).not.toContain(hang);
  });

  it('al hacer la anterior, toca N días después; deshacer la devuelve a la espera', () => {
    const { db, me, wash, hang } = setup();
    const done = completeTask(db, { taskId: wash, memberId: me.id, today: TODAY, now: NOW });
    expect(viewOf(db, hang)).toMatchObject({ waiting: false, due: '2026-12-09' });
    expect(viewOf(db, hang, '2026-12-09')).toMatchObject({ status: 'today', urgency: 1 });
    expect(viewOf(db, hang, '2026-12-11')).toMatchObject({ status: 'overdue', overdueDays: 2 });
    undoCompletion(db, done, NOW);
    expect(viewOf(db, hang).waiting).toBe(true);
  });

  it('hecha la dependiente, vuelve a esperar a la siguiente vez', () => {
    const { db, me, wash, hang } = setup();
    completeTask(db, { taskId: wash, memberId: me.id, today: TODAY, now: NOW });
    const later = new Date('2026-12-09T10:00:00Z');
    completeTask(db, { taskId: hang, memberId: me.id, today: '2026-12-09', now: later });
    expect(viewOf(db, hang, '2026-12-10').waiting).toBe(true);
  });

  it('el mismo día: toca en cuanto se hace la anterior', () => {
    const { db, me, wash, hang } = setup();
    updateTask(db, hang, { after: { taskId: wash, days: 0 } }, NOW);
    expect(viewOf(db, hang).due).toBe('2026-12-08'); // en espera, nunca hoy
    completeTask(db, { taskId: wash, memberId: me.id, today: TODAY, now: NOW });
    expect(viewOf(db, hang)).toMatchObject({ waiting: false, status: 'today' });
  });

  it('cadenas de tres: C espera a B, que espera a A', () => {
    const { db, me, base, wash, hang } = setup();
    const fold = createTask(db, {
      ...base,
      title: 'Doblar ropa',
      frequencyDays: 1,
      after: { taskId: hang, days: 0 },
    });
    expect(viewOf(db, fold)).toMatchObject({ waiting: true, due: '2026-12-09' });
    completeTask(db, { taskId: wash, memberId: me.id, today: TODAY, now: NOW });
    expect(viewOf(db, fold).waiting).toBe(true);
  });

  it('no deja crear ciclos', () => {
    const { db, wash, hang } = setup();
    expect(() => updateTask(db, wash, { after: { taskId: hang, days: 1 } }, NOW)).toThrow();
    expect(() => updateTask(db, hang, { after: { taskId: hang, days: 1 } }, NOW)).toThrow();
    expect(() => updateTask(db, hang, { after: { taskId: wash, days: 99 } }, NOW)).toThrow();
  });

  it('soltarla o borrar la anterior la deja como tarea normal', () => {
    const { db, wash, hang } = setup();
    deleteTask(db, wash, NOW);
    expect(viewOf(db, hang)).toMatchObject({ afterTaskId: null, waiting: false, frequencyDays: 7 });
    const row = tasksQuery(db)
      .all()
      .find((t) => t.id === hang)!;
    expect(row.afterTaskId).toBeNull();
  });

  it('quitar la cadena al editar', () => {
    const { db, hang } = setup();
    updateTask(db, hang, { after: null, frequencyDays: 3 }, NOW);
    expect(viewOf(db, hang)).toMatchObject({ afterTaskId: null, frequencyDays: 3 });
  });
});
