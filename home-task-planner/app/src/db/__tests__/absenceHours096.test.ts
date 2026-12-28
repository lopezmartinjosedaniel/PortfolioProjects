import { addAbsence, loadAbsences } from '../personalRepo';
import { createHousehold, getMe } from '../repo';
import { members, tasks } from '../schema';
import { setTaskMode } from '../sharing';
import { createTestDb } from '@/test/testDb';
import { eq } from 'drizzle-orm';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const TODAY = '2026-12-09';
const NOW = new Date('2026-12-09T07:00:00Z');

function setup() {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: TODAY,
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
  const all = db.select().from(tasks).all();
  return { db, ana: getMe(db)!, all };
}

describe('ausencias por horas en el reparto (0.96, AH2)', () => {
  it('se guardan las horas y una tarea de la mañana pasa a quien está; la de la tarde, no', () => {
    const { db, ana, all } = setup();
    const [a, b] = all;
    db.update(tasks).set({ dayPart: 'morning', startDate: TODAY }).where(eq(tasks.id, a.id)).run();
    db.update(tasks)
      .set({ dayPart: 'afternoon', startDate: TODAY })
      .where(eq(tasks.id, b.id))
      .run();
    setTaskMode(db, a.id, 'fixed', 'luis', TODAY, NOW);
    setTaskMode(db, b.id, 'fixed', 'luis', TODAY, NOW);
    addAbsence(db, {
      memberId: 'luis',
      startDate: TODAY,
      endDate: TODAY,
      startTime: 9 * 60,
      endTime: 14 * 60,
      today: TODAY,
      now: NOW,
    });
    expect(loadAbsences(db)[0]).toMatchObject({ startTime: 540, endTime: 840 });
    const get = (id: string) => db.select().from(tasks).where(eq(tasks.id, id)).get()!;
    expect(get(a.id).assignedMemberId).toBe(ana.id);
    expect(get(b.id).assignedMemberId).toBe('luis');
  });

  it('no admite un tramo que acaba antes de empezar ni horas fuera del día', () => {
    const { db } = setup();
    const base = { memberId: 'luis', startDate: TODAY, endDate: TODAY, today: TODAY, now: NOW };
    expect(() => addAbsence(db, { ...base, startTime: 600, endTime: 540 })).toThrow(RangeError);
    expect(() => addAbsence(db, { ...base, startTime: 1440 })).toThrow(RangeError);
    expect(() => addAbsence(db, { ...base, endTime: 0 })).toThrow(RangeError);
  });
});
