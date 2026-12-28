import { eq } from 'drizzle-orm';

import { doneOnQuery, lastDoneQuery, roomsQuery, tasksQuery } from '../queries';
import {
  completeTask,
  createHousehold,
  createTaskInRooms,
  deleteRoom,
  getMe,
  updateTask,
} from '../repo';
import { completions, tasks } from '../schema';
import { buildRoomViews, buildTaskViews } from '../views';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const NOW = new Date('2026-12-14T10:00:00Z');
const TODAY = '2026-12-14';

function setup() {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina', 'bano', 'salon'],
    today: TODAY,
    now: NOW,
  });
  const rooms = roomsQuery(db).all();
  const [id] = createTaskInRooms(
    db,
    {
      householdId,
      title: 'Revisar las bombillas',
      frequencyDays: 7,
      intensity: 1,
      today: TODAY,
      now: NOW,
      wholeHouse: true,
    },
    rooms.map((r) => r.id),
  );
  const views = () =>
    buildTaskViews({
      tasks: tasksQuery(db).all(),
      rooms: roomsQuery(db).all(),
      lastDone: lastDoneQuery(db).all(),
      doneToday: doneOnQuery(db, TODAY).all(),
      today: TODAY,
    });
  return { db, id, rooms, views };
}

describe('tareas de toda la casa (0.48)', () => {
  it('una sola tarea que cuenta en cada habitación, con los minutos por habitación × habitaciones', () => {
    const { db, id, rooms, views } = setup();
    expect(
      tasksQuery(db)
        .all()
        .filter((t) => t.title === 'Revisar las bombillas'),
    ).toHaveLength(1);
    const v = views().find((t) => t.id === id)!;
    expect(v.wholeHouse).toBe(true);
    expect(v.roomName).toBe('Toda la casa');
    expect(v.estMinutes).toBe(v.perRoomMinutes * 3);
    // Cuenta en las tres habitaciones (en su progreso de hoy y en su lista).
    const before = buildRoomViews(
      roomsQuery(db).all(),
      views().filter((t) => t.id !== id),
    );
    const after = buildRoomViews(roomsQuery(db).all(), views());
    expect(after.map((r) => r.taskCount)).toEqual(before.map((r) => r.taskCount + 1));
    expect(rooms).toHaveLength(3);
  });

  it('al hacerla cuenta el total; lo cronometrado se aprende por habitación', () => {
    const { db, id, views } = setup();
    const me = getMe(db)!;
    const per = views().find((t) => t.id === id)!.perRoomMinutes;
    const done = completeTask(db, { taskId: id, memberId: me.id, today: TODAY, now: NOW });
    expect(db.select().from(completions).where(eq(completions.id, done)).get()!.minutes).toBe(
      per * 3,
    );
    // Cronometrada: 90 minutos en toda la casa son 30 por habitación.
    for (let i = 0; i < 3; i++) {
      completeTask(db, { taskId: id, memberId: me.id, today: TODAY, now: NOW, minutes: 90 });
    }
    expect(db.select().from(tasks).where(eq(tasks.id, id)).get()!.estMinutes).toBe(30);
    expect(views().find((t) => t.id === id)!.estMinutes).toBe(90);
  });

  it('borrar la habitación a la que apunta no la borra; volver a una habitación, sí cambia', () => {
    const { db, id, views } = setup();
    const anchor = db.select().from(tasks).where(eq(tasks.id, id)).get()!.roomId;
    deleteRoom(db, anchor, NOW);
    const after = db.select().from(tasks).where(eq(tasks.id, id)).get()!;
    expect(after.deletedAt).toBeNull();
    expect(after.roomId).not.toBe(anchor);
    expect(views().find((t) => t.id === id)!.estMinutes).toBe(after.estMinutes * 2);
    updateTask(db, id, { wholeHouse: false }, NOW);
    const v = views().find((t) => t.id === id)!;
    expect(v.wholeHouse).toBe(false);
    expect(v.roomName).not.toBe('Toda la casa');
  });
});
