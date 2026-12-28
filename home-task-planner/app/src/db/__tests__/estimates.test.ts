import { eq } from 'drizzle-orm';

import { ESTIMATES_KEY, recalcEstimatesOnce } from '../estimates';
import { getLocal } from '../personalRepo';
import { tasksQuery } from '../queries';
import { completeTask, createHousehold, getMe } from '../repo';
import { tasks } from '../schema';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const T0 = new Date(2026, 11, 15, 20, 0);
const TODAY = '2026-12-15';

describe('duración estimada con tiempos típicos', () => {
  it('las tareas nuevas nacen con su tiempo típico', () => {
    const db = createTestDb();
    createHousehold(db, {
      name: 'Casa',
      myName: 'Ana',
      roomTypes: ['cocina'],
      today: TODAY,
      now: T0,
    });
    const byTitle = new Map(
      tasksQuery(db)
        .all()
        .map((t) => [t.title, t.estMinutes]),
    );
    expect(byTitle.get('Sacar la basura')).toBe(5);
    expect(byTitle.get('Limpiar la nevera')).toBe(40);
  });

  it('recalcula una vez las que no tienen mediciones y respeta lo medido', () => {
    const db = createTestDb();
    createHousehold(db, {
      name: 'Casa',
      myName: 'Ana',
      roomTypes: ['cocina'],
      today: TODAY,
      now: T0,
    });
    const me = getMe(db)!;
    const all = tasksQuery(db).all();
    const basura = all.find((t) => t.title === 'Sacar la basura')!;
    const platos = all.find((t) => t.title === 'Fregar los platos')!;
    // Como antes de la 0.35: todas con el valor por intensidad.
    db.update(tasks).set({ estMinutes: 10 }).run();
    completeTask(db, { taskId: platos.id, memberId: me.id, today: TODAY, now: T0, minutes: 22 });

    const changed = recalcEstimatesOnce(db);
    expect(changed).toBeGreaterThan(0);
    const est = (id: string) => db.select().from(tasks).where(eq(tasks.id, id)).get()!.estMinutes;
    expect(est(basura.id)).toBe(5);
    expect(est(platos.id)).toBe(22);
    expect(getLocal(db, ESTIMATES_KEY)).toBe('2');

    db.update(tasks).set({ estMinutes: 10 }).where(eq(tasks.id, basura.id)).run();
    expect(recalcEstimatesOnce(db)).toBe(0);
    expect(est(basura.id)).toBe(10);
  });
});
