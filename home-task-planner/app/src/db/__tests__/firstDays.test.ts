import { eq } from 'drizzle-orm';

import { addOnboardingAppliances } from '../appliances';
import { spreadFirstDays } from '../firstDays';
import { completeTask, createHousehold } from '../repo';
import { members, tasks } from '../schema';
import { DEFAULT_COUNTS, planRooms } from '@/domain/onboarding';
import { diffDays } from '@/domain/dates';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));
jest.mock('@/db/client', () => ({ db: {} }));

const TODAY = '2027-01-01';
const NOW = new Date('2027-01-01T09:00:00Z');

function alta() {
  const db = createTestDb();
  createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: [],
    plan: planRooms(DEFAULT_COUNTS, [], 'normal', 2),
    today: TODAY,
    now: NOW,
  });
  addOnboardingAppliances(db, ['caldera', 'lavavajillas'], TODAY, NOW);
  return db;
}

describe('primer día repartido al crear el hogar (0.108, RV1 A)', () => {
  it('las diarias siguen tocando hoy y las demás caen dentro de su primer ciclo', () => {
    const db = alta();
    spreadFirstDays(db, TODAY, NOW);
    const list = db.select().from(tasks).all();
    expect(list.length).toBeGreaterThan(5);
    for (const t of list) {
      const offset = diffDays(TODAY, t.startDate);
      if (t.frequencyDays === 1) expect(offset).toBe(0);
      expect(offset).toBeGreaterThanOrEqual(0);
      expect(offset).toBeLessThan(Math.max(1, Math.min(t.frequencyDays, 28)));
    }
  });

  it('el primer día pide bastante menos que todas juntas', () => {
    const db = alta();
    const all = db.select().from(tasks).all();
    const total = all.reduce((s, t) => s + t.estMinutes, 0);
    spreadFirstDays(db, TODAY, NOW);
    const today = db
      .select()
      .from(tasks)
      .where(eq(tasks.startDate, TODAY))
      .all()
      .reduce((s, t) => s + t.estMinutes, 0);
    expect(today).toBeGreaterThan(0);
    expect(today).toBeLessThan(total / 2);
  });

  it('no mueve las tareas ya hechas', () => {
    const db = alta();
    const weekly = db
      .select()
      .from(tasks)
      .all()
      .filter((t) => t.frequencyDays >= 7);
    const target = weekly[weekly.length - 1];
    const me = db.select().from(members).get()!;
    completeTask(db, { taskId: target.id, memberId: me.id, today: TODAY, now: NOW });
    spreadFirstDays(db, TODAY, NOW);
    expect(db.select().from(tasks).where(eq(tasks.id, target.id)).get()!.startDate).toBe(TODAY);
  });
});
