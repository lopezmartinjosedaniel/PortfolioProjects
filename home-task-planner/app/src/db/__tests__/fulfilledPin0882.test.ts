import { planTask } from '../planning';
import { doneOnQuery, lastDoneQuery, roomsQuery, tasksQuery } from '../queries';
import { completeTask, createHousehold, getMe } from '../repo';
import { tasks } from '../schema';
import { buildTaskViews } from '../views';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

/**
 * Fallo de 0.88: una tarea diaria hecha a las 21:39 y fijada después para ese mismo día
 * (Planificar sin hora o Visitas en casa) salía al día siguiente como «vencida de ayer».
 */
const DAY = '2026-12-27';
const NEXT = '2026-12-28';

function setup() {
  const db = createTestDb();
  createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: DAY,
    now: new Date('2026-12-27T10:00:00Z'),
  });
  const id = db
    .select()
    .from(tasks)
    .all()
    .find((t) => t.title === 'Fregar los platos')!.id;
  const view = (today: string) =>
    buildTaskViews({
      tasks: tasksQuery(db).all(),
      rooms: roomsQuery(db).all(),
      lastDone: lastDoneQuery(db).all(),
      doneToday: doneOnQuery(db, today).all(),
      today,
    }).find((v) => v.id === id)!;
  return { db, id, me: getMe(db)!, view };
}

describe('fecha fijada ya cumplida (0.88.2)', () => {
  it('fijar para hoy una tarea ya hecha hoy no la deja vencida mañana', () => {
    const { db, id, me, view } = setup();
    completeTask(db, {
      taskId: id,
      memberId: me.id,
      today: DAY,
      now: new Date('2026-12-27T20:39:00Z'),
    });
    planTask(db, id, {
      date: DAY,
      minutes: null,
      today: DAY,
      now: new Date('2026-12-27T22:43:00Z'),
    });
    const v = view(NEXT);
    expect(v.status).not.toBe('overdue');
    expect(v.pinnedDate).toBeNull();
  });

  it('una fecha fijada más adelante sigue mandando', () => {
    const { db, id, me, view } = setup();
    completeTask(db, {
      taskId: id,
      memberId: me.id,
      today: DAY,
      now: new Date('2026-12-27T20:39:00Z'),
    });
    planTask(db, id, {
      date: '2026-12-30',
      minutes: 600,
      today: DAY,
      now: new Date('2026-12-27T22:43:00Z'),
    });
    const v = view(NEXT);
    expect(v.due).toBe('2026-12-30');
    expect(v.pinnedDate).toBe('2026-12-30');
  });

  it('sin hacer, la fecha fijada para hoy sigue mandando', () => {
    const { db, id, view } = setup();
    planTask(db, id, {
      date: DAY,
      minutes: null,
      today: DAY,
      now: new Date('2026-12-27T09:00:00Z'),
    });
    expect(view(DAY).due).toBe(DAY);
    expect(view(NEXT).status).toBe('overdue');
  });
});
