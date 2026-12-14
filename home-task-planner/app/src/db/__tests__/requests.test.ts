import { eq, sql } from 'drizzle-orm';

import { completeTask, createHousehold, getMe } from '../repo';
import {
  acceptRequest,
  cancelRequest,
  claimTask,
  createRequest,
  declineRequest,
  expireRequests,
  householdPendingIds,
  openRequestFor,
  requestTarget,
} from '../requests';
import { members, taskRequests, tasks } from '../schema';
import { assignPending, setAssignee } from '../sharing';
import { pickRequestTarget, requestStats } from '@/domain/requests';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const TODAY = '2026-12-09';
const NOW = new Date('2026-12-09T10:00:00Z');
const later = (hours: number) => new Date(NOW.getTime() + hours * 3600_000);

function setup(extra: string[] = ['luis']) {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: '2026-11-01',
    now: new Date('2026-11-01T10:00:00Z'),
  });
  for (const id of extra) {
    db.insert(members)
      .values({
        id,
        householdId,
        name: id,
        color: '#3B5BA9',
        isMe: false,
        // Con móvil: a quien no tiene no se le pide.
        userId: `usuario-${id}`,
        createdAt: '2026-11-01T00:00:00.000Z',
        updatedAt: NOW.toISOString(),
      })
      .run();
  }
  const ana = getMe(db)!;
  const task = db
    .select()
    .from(tasks)
    .all()
    .find((t) => t.title === 'Fregar el suelo')!;
  setAssignee(db, task.id, ana.id, NOW);
  const get = () => db.select().from(tasks).where(eq(tasks.id, task.id)).get()!;
  const ask = () =>
    createRequest(db, { taskId: task.id, fromMemberId: ana.id, today: TODAY, now: NOW });
  return { db, ana, task, get, ask };
}

describe('a quién se pide', () => {
  it('con dos personas, a la otra; con más, a la de menor carga restante', () => {
    expect(
      pickRequestTarget('a', [
        { id: 'a', remainingMinutes: 0, load: 0 },
        { id: 'b', remainingMinutes: 99, load: 99 },
      ]),
    ).toBe('b');
    expect(
      pickRequestTarget('a', [
        { id: 'a', remainingMinutes: 0, load: 0 },
        { id: 'b', remainingMinutes: 40, load: 0 },
        { id: 'c', remainingMinutes: 20, load: 50 },
        { id: 'd', remainingMinutes: 20, load: 10 },
      ]),
    ).toBe('d');
    expect(pickRequestTarget('a', [{ id: 'a', remainingMinutes: 0, load: 0 }])).toBeNull();
  });

  it('en el hogar, con tres personas va a quien menos tiene pendiente', () => {
    const { db, ana } = setup(['luis', 'eva']);
    const all = db.select().from(tasks).all();
    // Luis carga con todo lo demás; Eva no tiene nada.
    for (const t of all) setAssignee(db, t.id, 'luis', NOW);
    expect(requestTarget(db, ana.id, TODAY)).toBe('eva');
  });
});

describe('peticiones', () => {
  it('mientras espera sigue siendo mía; al aceptar pasa a la otra persona', () => {
    const { db, ana, get, ask } = setup();
    const id = ask();
    expect(get().assignedMemberId).toBe(ana.id);
    expect(() => ask()).toThrow('ya está pedida');
    acceptRequest(db, id, later(1));
    expect(get()).toMatchObject({ assignedMemberId: 'luis', openToAll: false });
    expect(db.select().from(taskRequests).get()).toMatchObject({ status: 'accepted' });
  });

  it('al rechazar queda pendiente del hogar y el reparto no la reasigna', () => {
    const { db, get, ask } = setup();
    declineRequest(db, ask(), later(1));
    expect(get()).toMatchObject({ assignedMemberId: null, openToAll: true });
    assignPending(db, TODAY, later(2));
    expect(get().assignedMemberId).toBeNull();
    expect(householdPendingIds(db)).toEqual([get().id]);
  });

  it('caduca a las 24 h y queda pendiente del hogar', () => {
    const { db, get, ask } = setup();
    ask();
    expect(expireRequests(db, later(23))).toBe(0);
    expect(expireRequests(db, later(25))).toBe(1);
    expect(get()).toMatchObject({ assignedMemberId: null, openToAll: true });
    expect(db.select().from(taskRequests).get()).toMatchObject({ status: 'expired' });
  });

  it('«me la quedo» y hacerla devuelven la tarea al reparto normal', () => {
    const { db, ana, get, ask } = setup();
    declineRequest(db, ask(), later(1));
    claimTask(db, get().id, ana.id, later(2));
    expect(get()).toMatchObject({ assignedMemberId: ana.id, openToAll: false });
    declineRequest(db, ask(), later(3));
    completeTask(db, { taskId: get().id, memberId: 'luis', today: TODAY, now: later(4) });
    expect(get().openToAll).toBe(false);
    expect(get().assignedMemberId).not.toBeNull();
  });

  it('hacerla mientras espera cierra la petición; cancelar la deja como estaba', () => {
    const { db, ana, get, ask } = setup();
    cancelRequest(db, ask(), later(1));
    expect(get().assignedMemberId).toBe(ana.id);
    const id = ask();
    completeTask(db, { taskId: get().id, memberId: ana.id, today: TODAY, now: later(2) });
    expect(openRequestFor(db, get().id)).toBeUndefined();
    expect(db.select().from(taskRequests).where(eq(taskRequests.id, id)).get()?.status).toBe(
      'closed',
    );
  });

  it('solo se pide lo propio y va a la cola de sincronización', () => {
    const { db, task, ask } = setup();
    setAssignee(db, task.id, 'luis', NOW);
    expect(() => ask()).toThrow('te toca a ti');
    setAssignee(db, task.id, getMe(db)!.id, NOW);
    ask();
    const rows = db.all(sql`SELECT table_name FROM outbox`) as { table_name: string }[];
    expect(rows.some((r) => r.table_name === 'task_requests')).toBe(true);
  });

  it('estadísticas por persona', () => {
    const stats = requestStats(
      [
        { fromMemberId: 'a', toMemberId: 'b', status: 'accepted' },
        { fromMemberId: 'a', toMemberId: 'b', status: 'declined' },
        { fromMemberId: 'b', toMemberId: 'a', status: 'expired' },
        { fromMemberId: 'a', toMemberId: 'b', status: 'cancelled' },
        { fromMemberId: 'a', toMemberId: 'b', status: 'open' },
      ],
      ['a', 'b'],
    );
    expect(stats.get('a')).toEqual({ sent: 2, accepted: 0, declined: 0, expired: 1 });
    expect(stats.get('b')).toEqual({ sent: 1, accepted: 1, declined: 1, expired: 0 });
  });
});
