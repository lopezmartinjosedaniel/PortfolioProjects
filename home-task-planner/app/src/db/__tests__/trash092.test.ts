import { roomsQuery, tasksQuery } from '../queries';
import {
  addRoom,
  createHousehold,
  createTask,
  deleteRoom,
  deleteTask,
  getMe,
  updateTask,
} from '../repo';
import { setTaskSteps } from '../steps';
import { taskSteps } from '../schema';
import { deletedWhen, recentlyDeleted, restoreRoom, restoreTask } from '../trash';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const NOW = new Date('2026-12-07T10:00:00Z');
const LATER = new Date('2026-12-07T10:05:00Z');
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
  const roomId = roomsQuery(db).all()[0].id;
  const base = { householdId, roomId, intensity: 1 as const, today: TODAY, now: NOW };
  return { db, householdId, roomId, base, me: getMe(db)! };
}

const alive = (db: ReturnType<typeof createTestDb>, id: string) =>
  tasksQuery(db)
    .all()
    .some((t) => t.id === id);

describe('recuperar lo eliminado (0.92, QB2)', () => {
  it('una tarea eliminada sale con quién y cuándo, y se recupera con sus pasos', () => {
    const { db, base, me } = setup();
    const id = createTask(db, { ...base, title: 'Barrer', frequencyDays: 7 });
    setTaskSteps(
      db,
      id,
      [
        { id: null, title: 'Mover sillas' },
        { id: null, title: 'Barrer' },
      ],
      NOW,
    );
    deleteTask(db, id, LATER);
    expect(alive(db, id)).toBe(false);
    const [item] = recentlyDeleted(db, LATER);
    expect(item).toMatchObject({ kind: 'task', id, title: 'Barrer', deletedBy: me.id });
    expect(restoreTask(db, id, new Date('2026-12-07T10:06:00Z'))).toBe(true);
    expect(alive(db, id)).toBe(true);
    const steps = db
      .select()
      .from(taskSteps)
      .all()
      .filter((s) => s.taskId === id && !s.deletedAt);
    expect(steps).toHaveLength(2);
    expect(recentlyDeleted(db, LATER)).toHaveLength(0);
  });

  it('«Deshacer» vuelve a encadenar las que iban detrás', () => {
    const { db, base } = setup();
    const wash = createTask(db, { ...base, title: 'Poner la lavadora', frequencyDays: 3 });
    const hang = createTask(db, { ...base, title: 'Tender', frequencyDays: 1 });
    updateTask(db, hang, { after: { taskId: wash, days: 0 } }, NOW);
    const undo = deleteTask(db, wash, LATER);
    expect(undo.chained.map((c) => c.id)).toEqual([hang]);
    expect(
      tasksQuery(db)
        .all()
        .find((t) => t.id === hang)?.afterTaskId,
    ).toBeNull();
    restoreTask(db, wash, LATER, undo.chained);
    expect(
      tasksQuery(db)
        .all()
        .find((t) => t.id === hang)?.afterTaskId,
    ).toBe(wash);
  });

  it('una habitación vuelve con sus tareas; sus tareas no salen sueltas en la lista', () => {
    const { db, householdId } = setup();
    const roomId = addRoom(db, {
      householdId,
      type: 'terraza',
      name: 'Terraza',
      withTemplate: true,
      today: TODAY,
      now: NOW,
    });
    deleteRoom(db, roomId, LATER);
    const list = recentlyDeleted(db, LATER);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ kind: 'room', title: 'Terraza', taskCount: 2 });
    restoreRoom(db, roomId, LATER);
    expect(
      roomsQuery(db)
        .all()
        .some((r) => r.id === roomId),
    ).toBe(true);
    expect(
      tasksQuery(db)
        .all()
        .filter((t) => t.roomId === roomId),
    ).toHaveLength(2);
  });

  it('una tarea cuya habitación ya no está vuelve a otra habitación', () => {
    const { db, householdId, base } = setup();
    const roomId = addRoom(db, {
      householdId,
      type: 'terraza',
      name: 'Terraza',
      withTemplate: false,
      today: TODAY,
      now: NOW,
    });
    const id = createTask(db, { ...base, roomId, title: 'Regar', frequencyDays: 2 });
    deleteTask(db, id, NOW);
    deleteRoom(db, roomId, LATER);
    restoreTask(db, id, LATER);
    const t = tasksQuery(db)
      .all()
      .find((x) => x.id === id)!;
    expect(t.roomId).not.toBe(roomId);
  });

  it('pasados 30 días ya no se ofrece', () => {
    const { db, base } = setup();
    const id = createTask(db, { ...base, title: 'Barrer', frequencyDays: 7 });
    deleteTask(db, id, NOW);
    expect(recentlyDeleted(db, new Date('2027-01-05T10:00:00Z'))).toHaveLength(1);
    expect(recentlyDeleted(db, new Date('2027-01-07T10:01:00Z'))).toHaveLength(0);
  });

  it('dice cuándo en el día local', () => {
    expect(deletedWhen(new Date(2026, 11, 7, 9).toISOString(), '2026-12-07')).toBe('hoy');
    expect(deletedWhen(new Date(2026, 11, 6, 23).toISOString(), '2026-12-07')).toBe('ayer');
    expect(deletedWhen(new Date(2026, 10, 25, 12).toISOString(), '2026-12-07')).toBe(
      'hace 12 días',
    );
  });
});
