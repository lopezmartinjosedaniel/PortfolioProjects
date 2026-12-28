import { and, eq, isNull } from 'drizzle-orm';

import { createRoutine } from '../habitsRepo';
import { mergeTasks } from '../duplicates';
import { changeCompletion, changeDoneBy } from '../history';
import { doneOnQuery, lastDoneQuery, roomsQuery, tasksQuery } from '../queries';
import { addOfflineMember } from '../offline';
import { completeTask, createHousehold, createTask, getMe } from '../repo';
import { completionMembers, completions, routineTasks, tasks } from '../schema';
import { buildTaskViews } from '../views';
import { ALL_DAYS } from '@/domain/time';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const T0 = new Date(2026, 11, 16, 20, 0);
const TODAY = '2026-12-16';

function setup() {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: TODAY,
    now: T0,
  });
  const me = getMe(db)!;
  const byTitle = (title: string) =>
    tasksQuery(db)
      .all()
      .find((t) => t.title === title)!;
  return { db, householdId, me, byTitle };
}

describe('fusionar duplicadas', () => {
  it('pasa el historial, las encadenadas y las rutinas a la que se queda', () => {
    const { db, householdId, me, byTitle } = setup();
    const keep = byTitle('Sacar la basura');
    const dropId = createTask(db, {
      householdId,
      roomId: keep.roomId,
      title: 'Sacar basura',
      frequencyDays: 2,
      intensity: 1,
      today: TODAY,
      now: T0,
    });
    completeTask(db, { taskId: dropId, memberId: me.id, today: TODAY, now: T0, minutes: 7 });
    const afterId = createTask(db, {
      householdId,
      roomId: keep.roomId,
      title: 'Poner bolsa nueva',
      frequencyDays: 2,
      intensity: 1,
      today: TODAY,
      now: T0,
      after: { taskId: dropId, days: 0 },
    });
    const routineId = createRoutine(
      db,
      householdId,
      {
        name: 'Noche',
        timeMinutes: 21 * 60,
        daysMask: ALL_DAYS,
        ownerMemberId: me.id,
        taskIds: [dropId],
      },
      T0,
    );

    mergeTasks(db, keep.id, dropId, T0);

    const drop = db.select().from(tasks).where(eq(tasks.id, dropId)).get()!;
    expect(drop.deletedAt).not.toBeNull();
    const moved = db
      .select()
      .from(completions)
      .where(and(eq(completions.taskId, keep.id), isNull(completions.deletedAt)))
      .all();
    expect(moved).toHaveLength(1);
    expect(byTitle('Sacar la basura').estMinutes).toBe(7);
    expect(db.select().from(tasks).where(eq(tasks.id, afterId)).get()!.afterTaskId).toBe(keep.id);
    const links = db
      .select()
      .from(routineTasks)
      .where(and(eq(routineTasks.routineId, routineId), isNull(routineTasks.deletedAt)))
      .all();
    expect(links.map((l) => l.taskId)).toEqual([keep.id]);
    expect(() => mergeTasks(db, keep.id, dropId, T0)).toThrow();
  });
});

describe('quién la hizo', () => {
  it('cambia las personas del registro de hoy sin tocar los minutos', () => {
    const { db, me, byTitle } = setup();
    const otherId = addOfflineMember(db, 'Luis', T0);
    const task = byTitle('Fregar los platos');
    const c = completeTask(db, { taskId: task.id, memberId: me.id, today: TODAY, now: T0 });
    const minutes = db.select().from(completions).where(eq(completions.id, c)).get()!.minutes;

    const id = changeDoneBy(db, c, [otherId], TODAY, T0);
    const who = (cid: string) =>
      db
        .select()
        .from(completionMembers)
        .where(eq(completionMembers.completionId, cid))
        .all()
        .map((r) => r.memberId);
    expect(who(id)).toEqual([otherId]);
    expect(db.select().from(completions).where(eq(completions.id, id)).get()!.minutes).toBe(
      minutes,
    );

    const both = changeDoneBy(db, id, [me.id, otherId], TODAY, T0);
    expect(who(both).sort()).toEqual([me.id, otherId].sort());
    expect(db.select().from(completions).where(eq(completions.id, both)).get()!.isJoint).toBe(true);
  });

  it('Hoy y la ficha ven a la persona y los minutos nuevos (0.37.1)', () => {
    const { db, me, byTitle } = setup();
    const otherId = addOfflineMember(db, 'Luis', T0);
    const task = byTitle('Fregar los platos');
    const c = completeTask(db, { taskId: task.id, memberId: me.id, today: TODAY, now: T0 });
    const view = () =>
      buildTaskViews({
        tasks: tasksQuery(db).all(),
        rooms: roomsQuery(db).all(),
        lastDone: lastDoneQuery(db).all(),
        doneToday: doneOnQuery(db, TODAY).all(),
        today: TODAY,
        absences: [],
      }).find((v) => v.id === task.id)!;

    const id = changeCompletion(db, c, { memberIds: [otherId], minutes: 25 }, TODAY, T0);
    expect(view().doneTodayId).toBe(id);
    expect(view().doneTodayBy).toEqual([otherId]);
    expect(db.select().from(completions).where(eq(completions.id, id)).get()!.minutes).toBe(25);
    // Sin cambios no crea otro registro.
    expect(changeDoneBy(db, id, [otherId], TODAY, T0)).toBe(id);
  });
});
