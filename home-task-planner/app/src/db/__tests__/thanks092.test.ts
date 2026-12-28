import { addOfflineMember } from '../offline';
import { roomsQuery } from '../queries';
import { completeTask, createHousehold, createTask, getMe } from '../repo';
import { setThanks, thankedRecords, thanksOf } from '../thanks';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const NOW = new Date('2026-12-07T10:00:00Z');
const TODAY = '2026-12-07';

describe('gracias en los registros (0.92, QB4)', () => {
  it('se guardan en el registro y salen en los de quien la hizo', () => {
    const db = createTestDb();
    const householdId = createHousehold(db, {
      name: 'Casa',
      myName: 'Ana',
      roomTypes: ['cocina'],
      today: TODAY,
      now: NOW,
    });
    const ana = getMe(db)!.id;
    const luis = addOfflineMember(db, 'Luis', NOW);
    const roomId = roomsQuery(db).all()[0].id;
    const task = createTask(db, {
      householdId,
      roomId,
      title: 'Fregar los platos',
      frequencyDays: 1,
      intensity: 1,
      today: TODAY,
      now: NOW,
    });
    const c = completeTask(db, { taskId: task, memberId: luis, today: TODAY, now: NOW });
    setThanks(db, c, ana, true, NOW);
    expect(thanksOf(db, [c]).get(c)).toEqual([ana]);
    expect(thankedRecords(db, luis, '2026-12-01', '2026-12-07')).toEqual([
      { completionId: c, taskTitle: 'Fregar los platos', thanks: [ana] },
    ]);
    expect(thankedRecords(db, ana, '2026-12-01', '2026-12-07')).toEqual([]);
    setThanks(db, c, ana, false, NOW);
    expect(thanksOf(db, [c]).get(c)).toEqual([]);
  });
});
