import { eq } from 'drizzle-orm';

import { doneOnQuery, lastDoneQuery, roomsQuery, tasksQuery } from '../queries';
import { completeTask, createHousehold, getMe, undoCompletion } from '../repo';
import { completionMembers, completions, members, tasks } from '../schema';
import {
  activeMembers,
  assignPending,
  currentLoads,
  removeMember,
  setAssignee,
  setTaskMode,
} from '../sharing';
import { buildTaskViews, splitByAssignee } from '../views';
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
    // Ana creó el hogar hace semanas; Luis entró hace 7 días.
    now: new Date('2026-11-01T10:00:00Z'),
  });
  const ana = getMe(db)!;
  const luisId = 'luis';
  db.insert(members)
    .values({
      id: luisId,
      householdId,
      name: 'Luis',
      color: '#3B5BA9',
      isMe: false,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: NOW.toISOString(),
    })
    .run();
  const task = (title: string) =>
    db
      .select()
      .from(tasks)
      .all()
      .find((t) => t.title === title)!;
  return { db, householdId, ana, luisId, task };
}

describe('reparto', () => {
  it('una tarea nueva se asigna a alguien; las conjuntas a nadie', () => {
    const { db, ana, task } = setup();
    // Al crear el hogar solo estaba Ana.
    expect(task('Fregar los platos').assignedMemberId).toBe(ana.id);
    setTaskMode(db, task('Fregar los platos').id, 'joint', null, TODAY, NOW);
    expect(task('Fregar los platos').assignedMemberId).toBeNull();
  });

  it('al completar, la siguiente le toca a quien menos carga lleva', () => {
    const { db, ana, luisId, task } = setup();
    const platos = task('Fregar los platos').id;
    setAssignee(db, platos, ana.id, NOW);
    completeTask(db, { taskId: platos, memberId: ana.id, today: TODAY, now: NOW, minutes: 20 });
    expect(task('Fregar los platos').assignedMemberId).toBe(luisId);
    expect(currentLoads(db, TODAY).get(ana.id)).toBeGreaterThan(0);
  });

  it('deshacer devuelve el responsable anterior', () => {
    const { db, ana, task } = setup();
    const platos = task('Fregar los platos').id;
    setAssignee(db, platos, ana.id, NOW);
    const c = completeTask(db, { taskId: platos, memberId: ana.id, today: TODAY, now: NOW });
    undoCompletion(db, c, NOW);
    expect(task('Fregar los platos').assignedMemberId).toBe(ana.id);
  });

  it('las conjuntas se registran para todos y cuentan enteras para cada uno', () => {
    const { db, ana, luisId, task } = setup();
    const suelo = task('Fregar el suelo').id;
    const id = completeTask(db, {
      taskId: suelo,
      memberId: ana.id,
      today: TODAY,
      now: NOW,
      minutes: 40,
      together: true,
    });
    const c = db.select().from(completions).where(eq(completions.id, id)).get()!;
    expect(c.isJoint).toBe(true);
    const who = db
      .select()
      .from(completionMembers)
      .where(eq(completionMembers.completionId, id))
      .all()
      .map((r) => r.memberId)
      .sort();
    expect(who).toEqual([ana.id, luisId].sort());
    const loads = currentLoads(db, TODAY);
    // 40 min × 1,25 (intensidad media) para cada uno; Luis lleva 7 días: se escala a 14.
    expect(loads.get(ana.id)).toBeCloseTo(50);
    expect(loads.get(luisId)).toBeCloseTo(100);

    const views = buildTaskViews({
      tasks: tasksQuery(db).all(),
      rooms: roomsQuery(db).all(),
      lastDone: lastDoneQuery(db).all(),
      doneToday: doneOnQuery(db, TODAY).all(),
      today: TODAY,
    });
    expect(views.find((v) => v.id === suelo)?.doneTodayBy.sort()).toEqual([ana.id, luisId].sort());
  });

  it('las tareas fijas van siempre a la misma persona', () => {
    const { db, ana, luisId, task } = setup();
    const basura = task('Sacar la basura').id;
    setTaskMode(db, basura, 'fixed', luisId, TODAY, NOW);
    expect(task('Sacar la basura').assignedMemberId).toBe(luisId);
    completeTask(db, { taskId: basura, memberId: ana.id, today: TODAY, now: NOW });
    expect(task('Sacar la basura').assignedMemberId).toBe(luisId);
  });

  it('sacar a alguien reparte sus tareas y pasa sus fijas a rotar', () => {
    const { db, ana, luisId, task } = setup();
    const basura = task('Sacar la basura').id;
    setTaskMode(db, basura, 'fixed', luisId, TODAY, NOW);
    removeMember(db, luisId, TODAY, NOW);
    expect(activeMembers(db).map((m) => m.id)).toEqual([ana.id]);
    expect(task('Sacar la basura')).toMatchObject({ mode: 'rotating', assignedMemberId: ana.id });
    expect(assignPending(db, TODAY, NOW)).toBe(0);
  });

  it('en Hoy, lo mío incluye las conjuntas y las aún sin nadie', () => {
    const { db, ana, luisId, task } = setup();
    setAssignee(db, task('Fregar los platos').id, luisId, NOW);
    setTaskMode(db, task('Fregar el suelo').id, 'joint', null, TODAY, NOW);
    const views = buildTaskViews({
      tasks: tasksQuery(db).all(),
      rooms: roomsQuery(db).all(),
      lastDone: lastDoneQuery(db).all(),
      doneToday: doneOnQuery(db, TODAY).all(),
      today: TODAY,
    });
    const { mine, others } = splitByAssignee(views, ana.id);
    expect(others.map((v) => v.title)).toContain('Fregar los platos');
    expect(mine.map((v) => v.title)).toContain('Fregar el suelo');
    expect(splitByAssignee(views, null).others).toEqual([]);
  });
});
