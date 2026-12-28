import { lastDoneQuery, doneOnQuery, roomsQuery, tasksQuery } from '../queries';
import {
  addRoom,
  completeTask,
  createHousehold,
  createTask,
  createTaskInRooms,
  deleteRoom,
  deleteTask,
  getHousehold,
  getMe,
  postponeTask,
  setPostponedUntil,
  undoCompletion,
  updateTask,
} from '../repo';
import { buildRoomViews, buildTaskViews, houseProgress, todayLists } from '../views';
import { rooms, tasks } from '../schema';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const NOW = new Date('2026-12-07T10:00:00Z');
const TODAY = '2026-12-07';

function setup() {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: ' Casa ',
    myName: 'Ana',
    roomTypes: ['cocina', 'bano'],
    today: TODAY,
    now: NOW,
  });
  const me = getMe(db)!;
  return { db, householdId, me };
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

describe('repositorio', () => {
  it('crea el hogar con «yo» y las plantillas de cada habitación', () => {
    const { db } = setup();
    expect(getHousehold(db)?.name).toBe('Casa');
    expect(getMe(db)?.name).toBe('Ana');
    expect(
      roomsQuery(db)
        .all()
        .map((r) => r.name),
    ).toEqual(['Cocina', 'Baño']);
    expect(tasksQuery(db).all()).toHaveLength(8);
  });

  it('las tareas nuevas tocan hoy', () => {
    const { db } = setup();
    const lists = todayLists(views(db));
    expect(lists.today).toHaveLength(8);
    expect(lists.overdue).toHaveLength(0);
  });

  it('completar mueve la tarea a «hechas» y fija la próxima fecha', () => {
    const { db, me } = setup();
    const task = tasksQuery(db)
      .all()
      .find((t) => t.title === 'Limpiar el baño')!;
    completeTask(db, { taskId: task.id, memberId: me.id, today: TODAY, now: NOW });

    const v = views(db).find((x) => x.id === task.id)!;
    expect(v.doneTodayId).not.toBeNull();
    expect(v.due).toBe('2026-12-14');
    expect(todayLists(views(db)).done.map((x) => x.title)).toEqual(['Limpiar el baño']);

    const nextWeek = views(db, '2026-12-16').find((x) => x.id === task.id)!;
    expect(nextWeek.status).toBe('overdue');
    expect(nextWeek.overdueDays).toBe(2);
  });

  it('deshacer devuelve la tarea y su aplazamiento', () => {
    const { db, me } = setup();
    const task = tasksQuery(db).all()[0];
    postponeTask(db, task.id, '2026-12-08', NOW);
    const completionId = completeTask(db, {
      taskId: task.id,
      memberId: me.id,
      today: TODAY,
      now: NOW,
    });
    undoCompletion(db, completionId, NOW);

    const v = views(db).find((x) => x.id === task.id)!;
    expect(v.doneTodayId).toBeNull();
    expect(v.lastDone).toBeNull();
    expect(v.postponedUntil).toBe('2026-12-08');
    expect(v.status).toBe('upcoming');
  });

  it('aplazar saca la tarea de Hoy hasta la nueva fecha', () => {
    const { db } = setup();
    const task = tasksQuery(db).all()[0];
    postponeTask(db, task.id, '2026-12-10', NOW);
    expect(todayLists(views(db)).today.find((x) => x.id === task.id)).toBeUndefined();
    expect(views(db, '2026-12-10').find((x) => x.id === task.id)!.status).toBe('today');
  });

  it('deshacer un aplazamiento devuelve la tarea a vencida', () => {
    const { db } = setup();
    const task = tasksQuery(db).all()[0];
    const later = '2026-12-20';
    postponeTask(db, task.id, '2026-12-09', NOW);
    setPostponedUntil(db, task.id, null, NOW);
    expect(views(db, later).find((x) => x.id === task.id)!.status).toBe('overdue');
  });

  it('crea, edita y borra tareas', () => {
    const { db, householdId } = setup();
    const roomId = roomsQuery(db).all()[0].id;
    const id = createTask(db, {
      householdId,
      roomId,
      title: 'Limpiar el horno',
      frequencyDays: 30,
      intensity: 3,
      today: TODAY,
      now: NOW,
    });
    updateTask(db, id, { title: 'Limpiar horno y campana', intensity: 2 }, NOW);
    const edited = tasksQuery(db)
      .all()
      .find((t) => t.id === id)!;
    expect(edited.title).toBe('Limpiar horno y campana');
    expect(edited.estMinutes).toBe(30);

    deleteTask(db, id, NOW);
    expect(
      tasksQuery(db)
        .all()
        .find((t) => t.id === id),
    ).toBeUndefined();
  });

  it('valida nombre y frecuencia', () => {
    const { db, householdId } = setup();
    const roomId = roomsQuery(db).all()[0].id;
    const base = { householdId, roomId, intensity: 1 as const, today: TODAY, now: NOW };
    expect(() => createTask(db, { ...base, title: '  ', frequencyDays: 1 })).toThrow();
    expect(() => createTask(db, { ...base, title: 'X', frequencyDays: 0 })).toThrow(RangeError);
  });

  it('añade una habitación con plantilla y la borra con sus tareas', () => {
    const { db, householdId } = setup();
    const roomId = addRoom(db, {
      householdId,
      type: 'terraza',
      name: 'Terraza',
      withTemplate: true,
      today: TODAY,
      now: NOW,
    });
    expect(
      tasksQuery(db)
        .all()
        .filter((t) => t.roomId === roomId),
    ).toHaveLength(2);
    // Va al final con un orden pequeño (el servidor lo guarda como entero).
    const orders = roomsQuery(db)
      .all()
      .map((r) => r.sortOrder);
    expect(
      roomsQuery(db)
        .all()
        .find((r) => r.id === roomId)?.sortOrder,
    ).toBe(Math.max(...orders));
    expect(Math.max(...orders)).toBeLessThan(1000);
    deleteRoom(db, roomId, NOW);
    expect(
      roomsQuery(db)
        .all()
        .find((r) => r.id === roomId),
    ).toBeUndefined();
    expect(
      tasksQuery(db)
        .all()
        .filter((t) => t.roomId === roomId),
    ).toHaveLength(0);
  });

  it('calcula el estado de habitaciones y de la casa', () => {
    const { db, me } = setup();
    const bathTasks = tasksQuery(db)
      .all()
      .filter(
        (t) =>
          t.title.includes('baño') || t.title.includes('toallas') || t.title.includes('espejo'),
      );
    for (const t of bathTasks)
      completeTask(db, { taskId: t.id, memberId: me.id, today: TODAY, now: NOW });

    const rv = buildRoomViews(roomsQuery(db).all(), views(db));
    const bath = rv.find((r) => r.name === 'Baño')!;
    const kitchen = rv.find((r) => r.name === 'Cocina')!;
    // Progreso de hoy: hechas sobre vencidas + de hoy (+ hechas).
    expect(bath.progress).toBe(1);
    expect(bath.pending).toBe(0);
    expect(bath.doneToday).toBe(bathTasks.length);
    expect(kitchen.progress).toBe(0);
    expect(kitchen.pending).toBe(5);
    expect(houseProgress(rv)).toBe(bathTasks.length / (bathTasks.length + 5));
  });
});

describe('tarea en varias habitaciones', () => {
  it('crea una tarea en cada habitación elegida, cada una con su reparto', () => {
    const db = createTestDb();
    const householdId = createHousehold(db, {
      name: 'Casa',
      myName: 'Ana',
      roomTypes: ['cocina', 'salon', 'bano'],
      today: '2026-12-14',
      now: new Date('2026-12-14T10:00:00Z'),
    });
    const roomIds = db
      .select()
      .from(rooms)
      .all()
      .map((r) => r.id);
    const ids = createTaskInRooms(
      db,
      {
        householdId,
        title: 'Barrer',
        frequencyDays: 3,
        intensity: 1,
        oneOff: false,
        date: null,
        today: '2026-12-14',
        now: new Date('2026-12-14T10:00:00Z'),
      },
      [...roomIds, roomIds[0]],
    );
    expect(ids).toHaveLength(3);
    const created = db
      .select()
      .from(tasks)
      .all()
      .filter((t) => t.title === 'Barrer');
    expect(new Set(created.map((t) => t.roomId))).toEqual(new Set(roomIds));
    expect(created.every((t) => t.assignedMemberId === getMe(db)!.id)).toBe(true);
    expect(() =>
      createTaskInRooms(
        db,
        {
          householdId,
          title: 'X',
          frequencyDays: 1,
          intensity: 1,
          oneOff: false,
          date: null,
          today: '2026-12-14',
          now: new Date(),
        },
        [],
      ),
    ).toThrow('Elige al menos una habitación');
  });
});
