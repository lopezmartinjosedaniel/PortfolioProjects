import { eq } from 'drizzle-orm';

import { historyQuery, lastDoneQuery, roomsQuery, tasksQuery, doneOnQuery } from '../queries';
import { planTask, unplanTask } from '../planning';
import { completeTask, createHousehold, getMe, undoCompletion } from '../repo';
import { members, tasks } from '../schema';
import { buildTaskViews, groupHistory } from '../views';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const TODAY = '2026-12-08';
const NOW = new Date('2026-12-08T10:00:00Z');

function setup() {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: TODAY,
    now: NOW,
  });
  db.insert(members)
    .values({
      id: 'luis',
      householdId,
      name: 'Luis',
      color: '#3B5BA9',
      isMe: false,
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString(),
    })
    .run();
  const task = (title: string) =>
    db
      .select()
      .from(tasks)
      .all()
      .find((t) => t.title === title)!;
  const view = (id: string) =>
    buildTaskViews({
      tasks: tasksQuery(db).all(),
      rooms: roomsQuery(db).all(),
      lastDone: lastDoneQuery(db).all(),
      doneToday: doneOnQuery(db, TODAY).all(),
      today: TODAY,
    }).find((v) => v.id === id)!;
  return { db, ana: getMe(db)!, task, view };
}

describe('planificar', () => {
  it('fija día, hora y responsable; manda sobre la frecuencia', () => {
    const { db, task, view } = setup();
    const platos = task('Fregar los platos').id;
    planTask(db, platos, {
      date: '2026-12-11',
      minutes: 19 * 60,
      who: { kind: 'member', memberId: 'luis' },
      today: TODAY,
      now: NOW,
    });
    expect(view(platos)).toMatchObject({
      due: '2026-12-11',
      pinnedDate: '2026-12-11',
      pinnedMinutes: 19 * 60,
      assignedMemberId: 'luis',
    });
    unplanTask(db, platos, NOW);
    expect(view(platos).pinnedDate).toBeNull();
  });

  it('no deja planificar en el pasado', () => {
    const { db, task } = setup();
    expect(() =>
      planTask(db, task('Fregar los platos').id, {
        date: '2026-12-01',
        minutes: null,
        today: TODAY,
        now: NOW,
      }),
    ).toThrow(RangeError);
  });

  it('hacerla quita la planificación y deshacer la devuelve', () => {
    const { db, ana, task } = setup();
    const platos = task('Fregar los platos').id;
    planTask(db, platos, { date: TODAY, minutes: 600, today: TODAY, now: NOW });
    const c = completeTask(db, { taskId: platos, memberId: ana.id, today: TODAY, now: NOW });
    expect(task('Fregar los platos')).toMatchObject({ pinnedDate: null, pinnedMinutes: null });
    undoCompletion(db, c, NOW);
    expect(task('Fregar los platos')).toMatchObject({ pinnedDate: TODAY, pinnedMinutes: 600 });
  });
});

describe('historial', () => {
  it('un registro por vez hecha, con todas sus personas', () => {
    const { db, ana, task } = setup();
    completeTask(db, {
      taskId: task('Fregar el suelo').id,
      memberId: ana.id,
      today: TODAY,
      now: NOW,
      together: true,
      minutes: 30,
    });
    completeTask(db, {
      taskId: task('Fregar los platos').id,
      memberId: ana.id,
      today: TODAY,
      now: NOW,
    });
    const history = groupHistory(historyQuery(db, TODAY, TODAY).all());
    expect(history).toHaveLength(2);
    const suelo = history.find((h) => h.title === 'Fregar el suelo')!;
    expect(suelo).toMatchObject({ isJoint: true, minutes: 30, timed: true, roomName: 'Cocina' });
    expect(suelo.memberIds.sort()).toEqual([ana.id, 'luis'].sort());
    expect(groupHistory(historyQuery(db, '2026-12-09', '2026-12-31').all())).toEqual([]);
    expect(db.select().from(tasks).where(eq(tasks.id, suelo.taskId)).get()).toBeDefined();
  });
});
