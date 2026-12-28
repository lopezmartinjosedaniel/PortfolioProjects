import { eq } from 'drizzle-orm';

import { addOfflineMember } from '../offline';
import {
  applyRealFrequency,
  dismissRealFrequency,
  realFrequencyList,
  realIntervalOf,
} from '../realFrequency';
import { completeTask, createHousehold, createTask, getHousehold, getMe } from '../repo';
import { rooms, tasks } from '../schema';
import { addDays } from '@/domain/dates';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));
jest.mock('@/db/client', () => ({ db: {} }));

const START = '2027-01-04';
const TODAY = '2027-03-29';
const NOW = new Date('2027-03-29T10:00:00Z');

function setup() {
  const db = createTestDb();
  createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['salon'],
    today: START,
    now: new Date('2027-01-01T10:00:00Z'),
  });
  const room = db.select().from(rooms).get()!;
  const id = createTask(db, {
    householdId: getHousehold(db)!.id,
    roomId: room.id,
    title: 'Limpiar cristales',
    frequencyDays: 7,
    intensity: 2,
    today: START,
    now: new Date('2027-01-01T10:00:00Z'),
  });
  const me = getMe(db)!;
  // Cada 14 días de verdad.
  for (let i = 0; i < 6; i++) {
    const day = addDays(START, i * 14);
    completeTask(db, {
      taskId: id,
      memberId: me.id,
      today: day,
      now: new Date(`${day}T10:00:00Z`),
    });
  }
  return { db, id };
}

describe('frecuencia real en la base de datos (0.98, FR)', () => {
  it('propone el cambio, lo aplica y se deshace', () => {
    const { db, id } = setup();
    expect(realIntervalOf(db, id)).toBe(14);
    const list = realFrequencyList(db).filter((c) => c.id === id);
    expect(list).toEqual([expect.objectContaining({ from: 7, to: 14 })]);
    const result = applyRealFrequency(db, list, TODAY, NOW);
    expect(result.applied).toBe(1);
    expect(result.loads).toEqual([]);
    expect(db.select().from(tasks).where(eq(tasks.id, id)).get()!.frequencyDays).toBe(14);
    expect(realFrequencyList(db).some((c) => c.id === id)).toBe(false);
    result.undo();
    expect(db.select().from(tasks).where(eq(tasks.id, id)).get()!.frequencyDays).toBe(7);
  });

  it('con varias personas enseña la carga de cada una antes y después', () => {
    const { db, id } = setup();
    addOfflineMember(db, 'Luis', NOW);
    const list = realFrequencyList(db).filter((c) => c.id === id);
    const result = applyRealFrequency(db, list, TODAY, NOW);
    expect(result.loads.map((l) => l.name).sort()).toEqual(['Ana', 'Luis']);
    for (const l of result.loads) {
      expect(Number.isFinite(l.before) && Number.isFinite(l.after)).toBe(true);
    }
  });

  it('«Dejarlas así» la quita de la lista', () => {
    const { db, id } = setup();
    dismissRealFrequency(db, realFrequencyList(db));
    expect(realFrequencyList(db).some((c) => c.id === id)).toBe(false);
  });
});
