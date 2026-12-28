import { roomsQuery } from '../queries';
import {
  completeTask,
  createHousehold,
  createTask,
  createTaskInRooms,
  deleteTask,
  getMe,
} from '../repo';
import { checkStep, clearSteps, setTaskSteps, stepProgressByTask, taskStepsOf } from '../steps';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const NOW = new Date('2026-12-07T10:00:00Z');
const LATER = new Date('2026-12-07T11:00:00Z');
const TODAY = '2026-12-07';

function setup() {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina', 'bano'],
    today: TODAY,
    now: NOW,
  });
  const me = getMe(db)!;
  const roomIds = roomsQuery(db)
    .all()
    .map((r) => r.id);
  const base = { householdId, roomId: roomIds[0], intensity: 1 as const, today: TODAY, now: NOW };
  return { db, me, base, roomIds };
}

const titles = (rows: { title: string }[]) => rows.map((r) => r.title);

describe('pasos de una tarea (HU4.6)', () => {
  it('se crean con la tarea, se marcan y se desmarcan al completarla', () => {
    const { db, me, base } = setup();
    const id = createTask(db, {
      ...base,
      title: 'Limpiar el baño',
      frequencyDays: 7,
      steps: ['Espejo', '  ', 'Lavabo', 'Suelo'],
    });
    const steps = taskStepsOf(db, id);
    expect(titles(steps)).toEqual(['Espejo', 'Lavabo', 'Suelo']);
    expect(steps.every((s) => s.householdId === base.householdId)).toBe(true);

    checkStep(db, steps[0].id, true, LATER);
    checkStep(db, steps[1].id, true, LATER);
    expect(stepProgressByTask(db).get(id)).toEqual({ done: 2, total: 3 });
    checkStep(db, steps[1].id, false, LATER);
    expect(stepProgressByTask(db).get(id)).toEqual({ done: 1, total: 3 });

    completeTask(db, { taskId: id, memberId: me.id, today: TODAY, now: LATER });
    expect(stepProgressByTask(db).get(id)).toEqual({ done: 0, total: 3 });
  });

  it('al editarlos conserva las marcas de los que siguen', () => {
    const { db, base } = setup();
    const id = createTask(db, { ...base, title: 'Baño', frequencyDays: 7, steps: ['A', 'B', 'C'] });
    const [a, b] = taskStepsOf(db, id);
    checkStep(db, a.id, true, LATER);
    setTaskSteps(
      db,
      id,
      [
        { id: b.id, title: 'B' },
        { id: a.id, title: 'A bien' },
        { id: null, title: 'D' },
      ],
      LATER,
    );
    const after = taskStepsOf(db, id);
    expect(titles(after)).toEqual(['B', 'A bien', 'D']);
    expect(after[1].id).toBe(a.id);
    expect(after[1].checkedAt).not.toBeNull();
    // El quitado queda borrado (lógicamente, para que se sincronice).
    expect(stepProgressByTask(db).get(id)).toEqual({ done: 1, total: 3 });

    clearSteps(db, id, LATER);
    expect(stepProgressByTask(db).get(id)).toEqual({ done: 0, total: 3 });
  });

  it('en varias habitaciones cada tarea tiene sus pasos, y se borran con la tarea', () => {
    const { db, base, roomIds } = setup();
    const ids = createTaskInRooms(
      db,
      { ...base, title: 'Barrer', frequencyDays: 3, steps: ['Rincones', 'Centro'] },
      roomIds,
    );
    expect(ids).toHaveLength(2);
    const [x, y] = ids.map((id) => taskStepsOf(db, id));
    expect(titles(x)).toEqual(['Rincones', 'Centro']);
    expect(x[0].id).not.toBe(y[0].id);

    deleteTask(db, ids[0], LATER);
    expect(taskStepsOf(db, ids[0])).toEqual([]);
    expect(stepProgressByTask(db).has(ids[0])).toBe(false);
    expect(taskStepsOf(db, ids[1])).toHaveLength(2);
  });

  it('una tarea sin pasos no aparece en el progreso', () => {
    const { db, base } = setup();
    const id = createTask(db, { ...base, title: 'Fregar', frequencyDays: 1 });
    expect(taskStepsOf(db, id)).toEqual([]);
    expect(stepProgressByTask(db).has(id)).toBe(false);
  });
});
