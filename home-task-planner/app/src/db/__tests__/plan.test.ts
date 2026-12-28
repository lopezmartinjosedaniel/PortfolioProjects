import { eq, sql } from 'drizzle-orm';

import { addDays } from '@/domain/dates';

import { clearPlanOverrides, setPlanAssignee, weekPlanData } from '../plan';
import { completeTask, createHousehold, getMe } from '../repo';
import { members, tasks } from '../schema';
import { assignPending, setTaskMode } from '../sharing';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const TODAY = '2026-12-07';
const NOW = new Date('2026-12-07T10:00:00Z');

function setup() {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: TODAY,
    now: new Date('2026-11-01T10:00:00Z'),
  });
  const ana = getMe(db)!;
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
  // Una tarea diaria, de Ana hoy.
  const fregar = db
    .select()
    .from(tasks)
    .all()
    .find((t) => t.title === 'Fregar los platos')!;
  db.update(tasks)
    .set({ frequencyDays: 1, startDate: TODAY, assignedMemberId: ana.id })
    .where(eq(tasks.id, fregar.id))
    .run();
  return { db, ana, fregarId: fregar.id };
}

const assigned = (db: ReturnType<typeof createTestDb>, id: string) =>
  db.select().from(tasks).where(eq(tasks.id, id)).get()!.assignedMemberId;

describe('reparto de la semana (base de datos)', () => {
  it('propone la semana con lo de hoy y lo de los próximos días', () => {
    const { db, ana, fregarId } = setup();
    const plan = weekPlanData(db, TODAY);
    const fregar = plan.items.filter((i) => i.taskId === fregarId);
    expect(fregar).toHaveLength(7);
    expect(fregar[0]).toMatchObject({ date: TODAY, memberId: ana.id, source: 'current' });
    expect(fregar.slice(1).every((i) => i.source === 'proposed')).toBe(true);
    expect(plan.minutes.get('luis')).toBeGreaterThan(0);
  });

  it('un cambio a mano para otro día se aplica cuando llega su turno y se sincroniza', () => {
    const { db, ana, fregarId } = setup();
    const tomorrow = addDays(TODAY, 1);
    setPlanAssignee(db, { taskId: fregarId, date: tomorrow, first: false }, ana.id, TODAY, NOW);
    expect(
      weekPlanData(db, TODAY).items.find((i) => i.taskId === fregarId && i.date === tomorrow),
    ).toMatchObject({ memberId: ana.id, source: 'manual' });
    const queued = db.all(sql`SELECT table_name FROM outbox`) as { table_name: string }[];
    expect(queued.some((r) => r.table_name === 'plan_overrides')).toBe(true);

    // Ana friega hoy: por carga le tocaría a Luis, pero mañana se eligió a Ana.
    completeTask(db, { taskId: fregarId, memberId: ana.id, today: TODAY, now: NOW });
    expect(assigned(db, fregarId)).toBe(ana.id);

    // Quitar el cambio a mano: vuelve al reparto por carga.
    expect(clearPlanOverrides(db, TODAY, addDays(TODAY, 6), NOW)).toBe(1);
    expect(
      weekPlanData(db, TODAY).items.find((i) => i.taskId === fregarId && i.date === tomorrow)
        ?.source,
    ).not.toBe('manual');
  });

  it('la próxima vez se cambia al momento; «automático» vuelve a la carga', () => {
    const { db, fregarId } = setup();
    setPlanAssignee(db, { taskId: fregarId, date: TODAY, first: true }, 'luis', TODAY, NOW);
    expect(assigned(db, fregarId)).toBe('luis');
    setTaskMode(db, fregarId, 'rotating', null, TODAY, NOW);
    setPlanAssignee(db, { taskId: fregarId, date: TODAY, first: true }, null, TODAY, NOW);
    expect(assigned(db, fregarId)).not.toBeNull();
  });

  it('un cambio a mano que llega por sincronización corrige la próxima vez', () => {
    const { db, ana, fregarId } = setup();
    // Llega del otro móvil un cambio para hoy (más nuevo que la asignación).
    setPlanAssignee(
      db,
      { taskId: fregarId, date: TODAY, first: false },
      'luis',
      TODAY,
      new Date('2026-12-07T11:00:00Z'),
    );
    expect(assigned(db, fregarId)).toBe(ana.id);
    expect(assignPending(db, TODAY, new Date('2026-12-07T11:00:01Z'))).toBe(1);
    expect(assigned(db, fregarId)).toBe('luis');
  });
});
