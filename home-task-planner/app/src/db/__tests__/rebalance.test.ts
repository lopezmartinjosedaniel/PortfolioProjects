import { eq } from 'drizzle-orm';

import { createRequest } from '../requests';
import { tasksQuery } from '../queries';
import { applyRebalance, weekRebalance } from '../rebalance';
import { completeTask, createHousehold, getMe } from '../repo';
import { members, tasks } from '../schema';
import { setTaskMode } from '../sharing';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

// Miércoles: la semana empezó el lunes 14.
const TODAY = '2026-12-16';
const NOW = new Date(2026, 11, 16, 10, 0);

function setup() {
  const db = createTestDb();
  createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina', 'bano'],
    today: '2026-11-01',
    now: new Date(2026, 10, 1, 10, 0),
  });
  const me = getMe(db)!;
  const luis = 'luis';
  db.insert(members)
    .values({
      id: luis,
      householdId: me.householdId,
      name: 'Luis',
      color: '#3B5BA9',
      isMe: false,
      userId: 'usuario-luis',
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: NOW.toISOString(),
    })
    .run();
  return { db, me, luis };
}

const owner = (db: ReturnType<typeof setup>['db'], id: string) =>
  db.select().from(tasks).where(eq(tasks.id, id)).get()!.assignedMemberId;

describe('recalcular reparto (0.39)', () => {
  it('quien ha hecho más esta semana suelta tareas pendientes, y se puede aplicar', () => {
    const { db, me, luis } = setup();
    const all = tasksQuery(db).all();
    // Todo es de Ana y además ha hecho dos el lunes.
    for (const t of all)
      db.update(tasks).set({ assignedMemberId: me.id }).where(eq(tasks.id, t.id)).run();
    completeTask(db, {
      taskId: all[0].id,
      memberId: me.id,
      today: '2026-12-14',
      now: new Date(2026, 11, 14, 10),
    });
    completeTask(db, {
      taskId: all[1].id,
      memberId: me.id,
      today: '2026-12-14',
      now: new Date(2026, 11, 14, 11),
    });

    const r = weekRebalance(db, TODAY);
    expect(r.changes.length).toBeGreaterThan(0);
    // La semana (hecho + pendiente) queda más pareja: Luis recoge parte de lo de Ana.
    const gap = (m: Map<string, number>) => Math.abs(m.get(me.id)! - m.get(luis)!);
    expect(gap(r.after)).toBeLessThan(gap(r.before));
    expect(r.after.get(luis)!).toBeGreaterThan(r.before.get(luis)!);

    applyRebalance(db, r, NOW);
    for (const c of r.changes) expect(owner(db, c.taskId)).toBe(c.to);
    // Recalcular otra vez no vuelve a mover nada.
    expect(weekRebalance(db, TODAY).changes).toEqual([]);
  });

  it('no mueve las fijas ni las que tienen una petición pendiente', () => {
    const { db, me } = setup();
    const all = tasksQuery(db).all();
    for (const t of all)
      db.update(tasks).set({ assignedMemberId: me.id }).where(eq(tasks.id, t.id)).run();
    setTaskMode(db, all[0].id, 'fixed', me.id, TODAY, NOW);
    createRequest(db, { taskId: all[1].id, fromMemberId: me.id, today: TODAY, now: NOW });
    const moved = weekRebalance(db, TODAY).changes.map((c) => c.taskId);
    expect(moved).not.toContain(all[0].id);
    expect(moved).not.toContain(all[1].id);
  });
});
