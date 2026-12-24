import { eq } from 'drizzle-orm';

import {
  ACHIEVEMENTS_SEEN_KEY,
  achievementsData,
  setAchievementsDemo,
  startAchievementsDemo,
  stopAchievementsDemo,
} from '../achievementsData';
import { getLocal, setLocal } from '../personalRepo';
import { completeTask, createHousehold, getMe } from '../repo';
import { tasks } from '../schema';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

describe('logros con la base de datos', () => {
  it('cuenta tareas, minutos y días al día del historial', () => {
    const db = createTestDb();
    createHousehold(db, {
      name: 'Casa',
      myName: 'Ana',
      roomTypes: ['cocina'],
      today: '2026-12-01',
      now: new Date('2026-12-01T10:00:00Z'),
    });
    const me = getMe(db)!;
    // Una sola tarea diaria, hecha cada día del 1 al 5.
    const [keep, ...rest] = db.select().from(tasks).all();
    for (const t of rest) db.delete(tasks).where(eq(tasks.id, t.id)).run();
    db.update(tasks).set({ frequencyDays: 1, startDate: '2026-12-01' }).run();
    for (const day of ['01', '02', '03', '04', '05']) {
      completeTask(db, {
        taskId: keep.id,
        memberId: me.id,
        today: `2026-12-${day}`,
        now: new Date(`2026-12-${day}T10:00:00Z`),
      });
    }
    const { totals, list } = achievementsData(db, '2026-12-06');
    expect(totals.completions).toBe(5);
    expect(totals.runs).toMatchObject({ current: 5, best: 5 });
    expect(list.find((p) => p.family.id === 'aldia')).toMatchObject({ reached: 3, next: 7 });
  });

  it('reutiliza el cálculo hasta que algo cambia en la base de datos (D8)', () => {
    const db = createTestDb();
    createHousehold(db, {
      name: 'Casa',
      myName: 'Ana',
      roomTypes: ['cocina'],
      today: '2026-12-01',
      now: new Date('2026-12-01T10:00:00Z'),
    });
    const me = getMe(db)!;
    const first = achievementsData(db, '2026-12-06');
    expect(achievementsData(db, '2026-12-06')).toBe(first);
    // Otro día, otro cálculo.
    expect(achievementsData(db, '2026-12-07')).not.toBe(first);
    const before = achievementsData(db, '2026-12-06');
    completeTask(db, {
      taskId: db.select().from(tasks).all()[0].id,
      memberId: me.id,
      today: '2026-12-05',
      now: new Date('2026-12-05T10:00:00Z'),
    });
    const after = achievementsData(db, '2026-12-06');
    expect(after).not.toBe(before);
    expect(after.totals.completions).toBe(before.totals.completions + 1);
    // Otra base de datos no ve la de antes.
    expect(achievementsData(createTestDb(), '2026-12-06').totals.completions).toBe(0);
  });

  it('sin historial no hay nada', () => {
    const { totals } = achievementsData(createTestDb(), '2026-12-06');
    expect(totals).toMatchObject({ completions: 0, minutes: 0, activityBest: 0 });
  });

  it('el modo de prueba simula valores y al salir deja todo como estaba', () => {
    const db = createTestDb();
    setLocal(db, ACHIEVEMENTS_SEEN_KEY, 'tareas:50');
    startAchievementsDemo(db, '2026-12-06');
    expect(achievementsData(db, '2026-12-06')).toMatchObject({ demo: true });
    setAchievementsDemo(db, { aldia: 7 });
    setLocal(db, ACHIEVEMENTS_SEEN_KEY, 'tareas:50,aldia:3,aldia:7');
    const demo = achievementsData(db, '2026-12-06');
    expect(demo.list.find((p) => p.family.id === 'aldia')).toMatchObject({ reached: 7 });
    stopAchievementsDemo(db);
    expect(achievementsData(db, '2026-12-06')).toMatchObject({
      demo: false,
      totals: { completions: 0 },
    });
    expect(getLocal(db, ACHIEVEMENTS_SEEN_KEY)).toBe('tareas:50');
  });
});
