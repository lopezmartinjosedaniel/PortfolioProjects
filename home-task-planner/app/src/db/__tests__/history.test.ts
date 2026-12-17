import { eq, sql } from 'drizzle-orm';

import { changeCompletion, deleteCompletion, logCompletion } from '../history';
import { historyQuery, lastDoneQuery } from '../queries';
import { completeTask, createHousehold, getMe, postponeTask } from '../repo';
import { members, tasks } from '../schema';
import { groupHistory } from '../views';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const TODAY = '2026-12-09';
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
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: NOW.toISOString(),
    })
    .run();
  const task = db
    .select()
    .from(tasks)
    .all()
    .find((t) => t.title === 'Fregar el suelo')!;
  const get = () => db.select().from(tasks).where(eq(tasks.id, task.id)).get()!;
  const lastDone = () =>
    lastDoneQuery(db)
      .all()
      .find((r) => r.taskId === task.id)?.lastDone;
  const history = (from: string, to: string) => groupHistory(historyQuery(db, from, to).all());
  return { db, ana: getMe(db)!, task, get, lastDone, history };
}

describe('corregir días pasados', () => {
  it('apuntar algo de ayer lo deja como última vez y quita el aplazamiento', () => {
    const { db, ana, task, get, lastDone, history } = setup();
    postponeTask(db, task.id, '2026-12-12', NOW);
    logCompletion(db, {
      taskId: task.id,
      day: '2026-12-08',
      memberIds: [ana.id],
      today: TODAY,
      now: NOW,
    });
    expect(lastDone()).toBe('2026-12-08');
    expect(get().postponedUntil).toBeNull();
    const [rec] = history('2026-12-08', '2026-12-08');
    expect(rec).toMatchObject({ isJoint: false, memberIds: [ana.id] });
    expect(new Date(rec.completedAt).getHours()).toBe(12);
  });

  it('apuntar algo más antiguo que lo último no toca la tarea', () => {
    const { db, ana, task, get, lastDone } = setup();
    completeTask(db, { taskId: task.id, memberId: ana.id, today: TODAY, now: NOW });
    postponeTask(db, task.id, '2026-12-20', NOW);
    logCompletion(db, {
      taskId: task.id,
      day: '2026-12-01',
      memberIds: ['luis'],
      minutes: 25,
      today: TODAY,
      now: NOW,
    });
    expect(lastDone()).toBe(TODAY);
    expect(get().postponedUntil).toBe('2026-12-20');
  });

  it('con las dos personas cuenta como conjunta', () => {
    const { db, ana, task, history } = setup();
    logCompletion(db, {
      taskId: task.id,
      day: '2026-12-05',
      memberIds: [ana.id, 'luis'],
      today: TODAY,
      now: NOW,
    });
    expect(history('2026-12-05', '2026-12-05')[0]).toMatchObject({ isJoint: true });
  });

  it('no deja apuntar el futuro ni sin nadie', () => {
    const { db, ana, task } = setup();
    const base = { taskId: task.id, today: TODAY, now: NOW };
    expect(() => logCompletion(db, { ...base, day: '2026-12-10', memberIds: [ana.id] })).toThrow(
      RangeError,
    );
    expect(() => logCompletion(db, { ...base, day: '2026-12-08', memberIds: [] })).toThrow();
  });

  it('borrar uno antiguo no deshace lo de después; borrar el último sí', () => {
    const { db, ana, task, get, lastDone } = setup();
    const old = logCompletion(db, {
      taskId: task.id,
      day: '2026-12-01',
      memberIds: [ana.id],
      today: TODAY,
      now: NOW,
    });
    postponeTask(db, task.id, '2026-12-11', NOW);
    const last = completeTask(db, { taskId: task.id, memberId: ana.id, today: TODAY, now: NOW });
    deleteCompletion(db, old, NOW);
    expect(lastDone()).toBe(TODAY);
    deleteCompletion(db, last, NOW);
    expect(lastDone()).toBeUndefined();
    // El último se deshace del todo: vuelve el aplazamiento que tenía.
    expect(get().postponedUntil).toBe('2026-12-11');
  });

  it('cambiar quién la hizo y los minutos sustituye el registro y se sincroniza', () => {
    const { db, ana, task, history } = setup();
    const id = logCompletion(db, {
      taskId: task.id,
      day: '2026-12-06',
      memberIds: [ana.id],
      today: TODAY,
      now: NOW,
    });
    const outboxBefore = (db.all(sql`SELECT COUNT(*) AS n FROM outbox`) as { n: number }[])[0].n;
    const newId = changeCompletion(db, id, { memberIds: ['luis'], minutes: 40 }, TODAY, NOW);
    expect(newId).not.toBe(id);
    const recs = history('2026-12-06', '2026-12-06');
    expect(recs).toHaveLength(1);
    expect(recs[0]).toMatchObject({ id: newId, memberIds: ['luis'], minutes: 40, timed: true });
    const outboxAfter = (db.all(sql`SELECT COUNT(*) AS n FROM outbox`) as { n: number }[])[0].n;
    expect(outboxAfter).toBeGreaterThan(outboxBefore);
    // Sin cambios no hace nada.
    expect(changeCompletion(db, newId, { memberIds: ['luis'], minutes: 40 }, TODAY, NOW)).toBe(
      newId,
    );
  });
});
