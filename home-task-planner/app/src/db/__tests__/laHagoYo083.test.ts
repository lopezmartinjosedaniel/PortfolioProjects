import { eq } from 'drizzle-orm';

import { completeTask, createHousehold, getMe } from '../repo';
import { createRequest, giveBackTask, openRequestFor, requestsQuery, takeTask } from '../requests';
import { completionMembers, members, taskRequests, tasks } from '../schema';
import { openToHousehold, setAssignee } from '../sharing';
import { activeTaken, buildInbox } from '@/domain/inbox';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const NOW = new Date('2026-12-09T10:00:00Z');

function setup() {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: '2026-11-01',
    now: new Date('2026-11-01T10:00:00Z'),
  });
  db.insert(members)
    .values({
      id: 'luis',
      householdId,
      name: 'Luis',
      color: '#3B5BA9',
      isMe: false,
      userId: 'usuario-luis',
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: NOW.toISOString(),
    })
    .run();
  const ana = getMe(db)!;
  const task = db
    .select()
    .from(tasks)
    .all()
    .find((t) => t.title === 'Fregar el suelo')!;
  setAssignee(db, task.id, 'luis', NOW);
  const get = () => db.select().from(tasks).where(eq(tasks.id, task.id)).get()!;
  return { db, ana, task, get };
}

describe('«La hago yo» (0.83)', () => {
  it('coge la tarea de otra persona y le deja un aviso en su bandeja', () => {
    const { db, ana, task, get } = setup();
    const id = takeTask(db, task.id, ana.id, NOW);
    expect(id).not.toBeNull();
    expect(get().assignedMemberId).toBe(ana.id);
    const reqs = requestsQuery(db).all();
    const inbox = buildInbox(reqs, 'luis', NOW, null);
    expect(inbox.updates.map((r) => r.status)).toEqual(['taken']);
    expect(inbox.unseen).toBe(1);
    // A quien la coge no le llega nada.
    expect(buildInbox(reqs, ana.id, NOW, null).unseen).toBe(0);
  });

  it('el aviso vale hasta que se hace la tarea', () => {
    const { db, ana, task, get } = setup();
    takeTask(db, task.id, ana.id, NOW);
    const view = { id: task.id, assignedMemberId: get().assignedMemberId, doneTodayId: null };
    const reqs = requestsQuery(db).all();
    expect(activeTaken(reqs, { ...view, lastDone: null })?.fromMemberId).toBe('luis');
    expect(activeTaken(reqs, { ...view, lastDone: '2026-12-10' })).toBeNull();
    expect(activeTaken(reqs, { ...view, doneTodayId: 'c1', lastDone: null })).toBeNull();
  });

  it('deshacer o «Devolver» se la devuelve y quita el aviso', () => {
    const { db, ana, task, get } = setup();
    const id = takeTask(db, task.id, ana.id, NOW)!;
    expect(giveBackTask(db, id, NOW)).toBe(true);
    expect(get().assignedMemberId).toBe('luis');
    expect(buildInbox(requestsQuery(db).all(), 'luis', NOW, null).unseen).toBe(0);
    expect(giveBackTask(db, id, NOW)).toBe(false);
  });

  it('no se devuelve si ya la tiene otra persona', () => {
    const { db, ana, task } = setup();
    const id = takeTask(db, task.id, ana.id, NOW)!;
    setAssignee(db, task.id, 'luis', NOW);
    expect(giveBackTask(db, id, NOW)).toBe(false);
  });

  it('cuenta para quien la hace (LH4)', () => {
    const { db, ana, task } = setup();
    takeTask(db, task.id, ana.id, NOW);
    const cid = completeTask(db, {
      taskId: task.id,
      memberId: ana.id,
      today: '2026-12-09',
      now: NOW,
    });
    const who = db
      .select()
      .from(completionMembers)
      .where(eq(completionMembers.completionId, cid))
      .all()
      .map((r) => r.memberId);
    expect(who).toEqual([ana.id]);
  });

  it('una pendiente del hogar se coge sin aviso', () => {
    const { db, ana, task, get } = setup();
    openToHousehold(db, task.id, NOW);
    expect(takeTask(db, task.id, ana.id, NOW)).toBeNull();
    expect(get().assignedMemberId).toBe(ana.id);
    expect(get().openToAll).toBe(false);
    expect(db.select().from(taskRequests).all()).toHaveLength(0);
  });

  it('cierra la petición abierta de quien la tenía', () => {
    const { db, ana, task } = setup();
    setAssignee(db, task.id, ana.id, NOW);
    createRequest(db, { taskId: task.id, fromMemberId: ana.id, today: '2026-12-09', now: NOW });
    expect(openRequestFor(db, task.id)?.toMemberId).toBe('luis');
    expect(takeTask(db, task.id, 'luis', NOW)).not.toBeNull();
    expect(openRequestFor(db, task.id)).toBeUndefined();
  });

  it('no coge las conjuntas ni las propias', () => {
    const { db, ana, task } = setup();
    setAssignee(db, task.id, ana.id, NOW);
    expect(takeTask(db, task.id, ana.id, NOW)).toBeNull();
    db.update(tasks).set({ mode: 'joint' }).where(eq(tasks.id, task.id)).run();
    expect(takeTask(db, task.id, 'luis', NOW)).toBeNull();
  });
});
