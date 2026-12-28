import { eq } from 'drizzle-orm';

import { roomsQuery } from '../queries';
import {
  completeTask,
  createHousehold,
  createTask,
  getMe,
  setTaskMinutes,
  updateTask,
} from '../repo';
import { tasks } from '../schema';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const TODAY = '2026-12-07';
const at = (min: number) => new Date(Date.UTC(2026, 11, 7, 10, min));

function setup(wholeHouse = false) {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina', 'salon'],
    today: TODAY,
    now: at(0),
  });
  const roomId = roomsQuery(db).all()[0].id;
  const id = createTask(db, {
    householdId,
    roomId,
    title: 'Fregar los platos',
    frequencyDays: 1,
    intensity: 2,
    wholeHouse,
    today: TODAY,
    now: at(0),
  });
  const row = () => db.select().from(tasks).where(eq(tasks.id, id)).get()!;
  return { db, id, row, me: getMe(db)!.id };
}

describe('duración puesta a mano (0.93, DE1 B)', () => {
  it('vale hasta que se cronometra después; luego manda la mediana', () => {
    const { db, id, row, me } = setup();
    completeTask(db, { taskId: id, memberId: me, minutes: 12, today: TODAY, now: at(1) });
    expect(row().estMinutes).toBe(12);
    setTaskMinutes(db, id, 25, at(2));
    expect(row().estMinutes).toBe(25);
    expect(row().estManualAt).toBe(at(2).toISOString());
    // Cambiar el nombre o la intensidad no la pisa.
    updateTask(db, id, { intensity: 3 }, at(3));
    expect(row().estMinutes).toBe(25);
    completeTask(db, { taskId: id, memberId: me, minutes: 16, today: '2026-12-08', now: at(4) });
    expect(row().estManualAt).toBeNull();
    expect(row().estMinutes).toBe(14);
  });

  it('«Que se calcule sola» la devuelve a lo medido o lo típico', () => {
    const { db, id, row } = setup();
    const before = row().estMinutes;
    setTaskMinutes(db, id, 40, at(1));
    setTaskMinutes(db, id, null, at(2));
    expect(row().estManualAt).toBeNull();
    expect(row().estMinutes).toBe(before);
    expect(() => setTaskMinutes(db, id, 0, at(3))).toThrow(RangeError);
  });

  it('en las de toda la casa se pone el total y se reparte (DE3 A)', () => {
    const { db, id, row } = setup(true);
    setTaskMinutes(db, id, 60, at(1));
    expect(row().estMinutes).toBe(30);
  });
});
