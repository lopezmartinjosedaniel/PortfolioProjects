import { eq, sql } from 'drizzle-orm';

import { exportSnapshot, importSnapshot, mergeSnapshot } from '../backup';
import { completeTask, createHousehold, getHousehold, getMe } from '../repo';
import { completionMembers, completions, tasks } from '../schema';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

/** Hogar con tres registros, como el de la copia. */
function household() {
  const db = createTestDb();
  createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: '2026-12-01',
    now: new Date('2026-12-01T10:00:00Z'),
  });
  const me = getMe(db)!;
  const [task] = db.select().from(tasks).all();
  for (const day of ['02', '03', '04']) {
    completeTask(db, {
      taskId: task.id,
      memberId: me.id,
      today: `2026-12-${day}`,
      now: new Date(`2026-12-${day}T10:00:00Z`),
    });
  }
  return { db, me, task, householdId: getHousehold(db)!.id };
}

const outbox = (db: ReturnType<typeof createTestDb>) =>
  (db.all(sql`SELECT table_name AS t, pk FROM outbox`) as { t: string; pk: string }[]).filter(
    (r) => r.t === 'completions',
  );

describe('añadir lo de una copia al volver al hogar (D3)', () => {
  it('añade lo que falta, no toca lo que ya hay y lo pone en la cola', () => {
    const { db, task, householdId } = household();
    const snapshot = exportSnapshot(db, new Date('2026-12-05T10:00:00Z'));

    // Lo que bajó del servidor: le falta el registro del día 4 y el del 3 cambió de minutos.
    importSnapshot(db, snapshot);
    db.run(sql`UPDATE sync_state SET applying = 1 WHERE id = 1`);
    const day4 = db.select().from(completions).where(eq(completions.doneOn, '2026-12-04')).get()!;
    db.delete(completionMembers).where(eq(completionMembers.completionId, day4.id)).run();
    db.delete(completions).where(eq(completions.id, day4.id)).run();
    db.update(completions).set({ minutes: 99 }).where(eq(completions.doneOn, '2026-12-03')).run();
    db.run(sql`DELETE FROM outbox WHERE seq IS NOT NULL`);
    db.run(sql`UPDATE sync_state SET applying = 0 WHERE id = 1`);

    const added = mergeSnapshot(db, snapshot, householdId);
    expect(added).toBe(2); // el registro y quién lo hizo
    const rows = db.select().from(completions).where(eq(completions.taskId, task.id)).all();
    expect(rows.map((r) => r.doneOn).sort()).toEqual(['2026-12-02', '2026-12-03', '2026-12-04']);
    expect(rows.find((r) => r.doneOn === '2026-12-03')!.minutes).toBe(99);
    expect(
      db.select().from(completionMembers).where(eq(completionMembers.completionId, day4.id)).all(),
    ).toHaveLength(1);
    expect(outbox(db).map((r) => JSON.parse(r.pk)[0])).toEqual([day4.id]);
  });

  it('no añade lo borrado, lo de otro hogar ni quién hizo un registro del servidor', () => {
    const { db, householdId } = household();
    const snapshot = exportSnapshot(db, new Date('2026-12-05T10:00:00Z'));
    const [first, second, third] = snapshot.tables.completions;
    first.deleted_at = '2026-12-04T00:00:00.000Z';
    second.household_id = 'otro';
    snapshot.tables.completion_members.push({ completion_id: third.id, member_id: 'otra' });
    importSnapshot(db, {
      ...snapshot,
      tables: { ...snapshot.tables, completions: [], completion_members: [] },
    });
    // En el servidor ya está el tercero, con otra persona.
    const c = third as Record<string, string | number>;
    db.run(
      sql`INSERT INTO completions (id, household_id, task_id, done_on, completed_at, minutes, created_at, updated_at)
          VALUES (${c.id}, ${c.household_id}, ${c.task_id}, ${c.done_on}, ${c.completed_at}, ${c.minutes}, ${c.created_at}, ${c.updated_at})`,
    );
    expect(mergeSnapshot(db, snapshot, householdId)).toBe(0);
  });
});
