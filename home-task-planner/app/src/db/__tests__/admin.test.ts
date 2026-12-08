import { eq } from 'drizzle-orm';

import { isAdmin } from '../admin';
import { createHousehold, getMe } from '../repo';
import { members } from '../schema';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

describe('admin del hogar', () => {
  it('es quien creó el hogar; quien se une después no lo es', () => {
    const db = createTestDb();
    expect(isAdmin(db)).toBe(false);
    createHousehold(db, {
      name: 'Casa',
      myName: 'Ana',
      roomTypes: ['cocina'],
      today: '2026-11-01',
      now: new Date('2026-11-01T10:00:00Z'),
    });
    expect(isAdmin(db)).toBe(true);
    const me = getMe(db)!;
    db.insert(members)
      .values({
        id: 'luis',
        householdId: me.householdId,
        name: 'Luis',
        color: '#3B5BA9',
        isMe: false,
        createdAt: '2026-11-05T00:00:00.000Z',
        updatedAt: '2026-11-05T00:00:00.000Z',
      })
      .run();
    expect(isAdmin(db)).toBe(true);
    // En el móvil de Luis (él es «yo»), no es admin.
    db.update(members).set({ isMe: false }).run();
    db.update(members).set({ isMe: true }).where(eq(members.id, 'luis')).run();
    expect(isAdmin(db)).toBe(false);
  });
});
