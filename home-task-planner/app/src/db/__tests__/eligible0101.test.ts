import { createHousehold, getMe } from '../repo';
import { members, tasks } from '../schema';
import { setTaskEligible } from '../sharing';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const NOW = new Date('2026-12-07T10:00:00Z');
const TODAY = '2026-12-07';

describe('quién puede hacerla en la base de datos (0.101, SB6)', () => {
  it('reasigna solo entre quien puede y se guarda como lista', () => {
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
        id: 'sam',
        householdId,
        name: 'Sam',
        color: '#3B5BA9',
        isMe: false,
        createdAt: '2026-11-01T00:00:00.000Z',
        updatedAt: NOW.toISOString(),
      })
      .run();
    const fregar = () =>
      db
        .select()
        .from(tasks)
        .all()
        .find((t) => t.title === 'Fregar los platos')!;
    setTaskEligible(db, fregar().id, 'sam', TODAY, NOW);
    expect(fregar().eligibleMemberIds).toBe('sam');
    expect(fregar().assignedMemberId).toBe('sam');
    setTaskEligible(db, fregar().id, ana.id, TODAY, NOW);
    expect(fregar().assignedMemberId).toBe(ana.id);
    setTaskEligible(db, fregar().id, null, TODAY, NOW);
    expect(fregar().eligibleMemberIds).toBeNull();
  });
});
