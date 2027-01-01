import { completeTask, createHousehold } from '../repo';
import { recentMinutes } from '../sharing';
import { members, tasks } from '../schema';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));
jest.mock('@/db/client', () => ({ db: {} }));

describe('minutos de 14 días en Hogar › Personas (0.108, RV3 A)', () => {
  it('suma los minutos de lo hecho en los últimos 14 días, no lo de antes', () => {
    const db = createTestDb();
    createHousehold(db, {
      name: 'Casa',
      myName: 'Ana',
      roomTypes: ['cocina'],
      today: '2027-01-01',
      now: new Date('2027-01-01T09:00:00Z'),
    });
    const me = db.select().from(members).get()!;
    const [a, b] = db.select().from(tasks).all();
    const done = (taskId: string, day: string, minutes: number) =>
      completeTask(db, {
        taskId,
        memberId: me.id,
        today: day,
        now: new Date(`${day}T10:00:00Z`),
        minutes,
      });
    done(a.id, '2027-01-02', 30);
    done(b.id, '2027-01-10', 8);
    done(a.id, '2027-01-20', 15);
    expect(recentMinutes(db, '2027-01-20').get(me.id)).toBe(23);
    expect(recentMinutes(db, '2027-02-20').get(me.id)).toBeUndefined();
  });
});
