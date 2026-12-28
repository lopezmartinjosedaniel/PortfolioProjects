import { eq } from 'drizzle-orm';

import { addRoom, createHousehold } from '../repo';
import { members, tasks } from '../schema';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const NOW = new Date('2026-12-09T10:00:00Z');

it('una habitación nueva con varias tareas se reparte entre las personas, no a una sola', () => {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: [],
    today: '2026-11-01',
    now: new Date('2026-11-01T10:00:00Z'),
  });
  db.insert(members)
    .values({
      id: 'luis',
      householdId,
      name: 'Luis',
      color: '#3B5BA9',
      isMe: false,
      userId: 'u-luis',
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: NOW.toISOString(),
    })
    .run();
  const roomId = addRoom(db, {
    householdId,
    type: 'cocina',
    name: 'Cocina',
    withTemplate: true,
    today: '2026-12-09',
    now: NOW,
  });
  const owners = db
    .select()
    .from(tasks)
    .where(eq(tasks.roomId, roomId))
    .all()
    .map((t) => t.assignedMemberId);
  expect(owners.length).toBeGreaterThan(2);
  expect(new Set(owners).size).toBe(2);
});
