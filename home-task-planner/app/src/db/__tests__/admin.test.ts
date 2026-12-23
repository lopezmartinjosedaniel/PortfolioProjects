import { eq } from 'drizzle-orm';

import { adminIds, canManageMember, isAdmin, isOwner, parseAdminIds, setAdmin } from '../admin';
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

describe('admins elegidos', () => {
  function setup() {
    const db = createTestDb();
    createHousehold(db, {
      name: 'Casa',
      myName: 'Ana',
      roomTypes: ['cocina'],
      today: '2026-11-01',
      now: new Date('2026-11-01T10:00:00Z'),
    });
    const me = getMe(db)!;
    for (const [id, at] of [
      ['luis', '2026-11-05'],
      ['eva', '2026-11-06'],
    ])
      db.insert(members)
        .values({
          id,
          householdId: me.householdId,
          name: id,
          color: '#3B5BA9',
          isMe: false,
          createdAt: `${at}T00:00:00.000Z`,
          updatedAt: `${at}T00:00:00.000Z`,
        })
        .run();
    return { db, ana: me.id };
  }
  const becomeMe = (db: ReturnType<typeof createTestDb>, id: string) => {
    db.update(members).set({ isMe: false }).run();
    db.update(members).set({ isMe: true }).where(eq(members.id, id)).run();
  };

  it('quien creó el hogar elige admins y puede quitarlos', () => {
    const { db, ana } = setup();
    expect(adminIds(db)).toEqual([ana]);
    setAdmin(db, 'luis', true, new Date('2026-11-07T00:00:00Z'));
    expect(adminIds(db)).toEqual([ana, 'luis']);
    becomeMe(db, 'luis');
    expect(isAdmin(db)).toBe(true);
    expect(isOwner(db)).toBe(false);
    becomeMe(db, 'eva');
    expect(isAdmin(db)).toBe(false);
    becomeMe(db, ana);
    setAdmin(db, 'luis', false, new Date('2026-11-08T00:00:00Z'));
    expect(adminIds(db)).toEqual([ana]);
  });

  it('nadie más puede elegir admins', () => {
    const { db } = setup();
    becomeMe(db, 'luis');
    expect(() => setAdmin(db, 'luis', true, new Date())).toThrow();
  });

  it('quien sale del hogar deja de ser admin y la lista rota se ignora', () => {
    const { db, ana } = setup();
    setAdmin(db, 'luis', true, new Date());
    db.update(members)
      .set({ deletedAt: '2026-11-09T00:00:00.000Z' })
      .where(eq(members.id, 'luis'))
      .run();
    expect(adminIds(db)).toEqual([ana]);
    expect(parseAdminIds('no es json')).toEqual([]);
    expect(parseAdminIds('["a",3]')).toEqual(['a']);
  });
});

describe('quién saca o pasa a otra persona a un móvil nuevo (0.58)', () => {
  const base = { meId: 'yo', ownerId: 'dueña', admin: true };
  it('un admin, a otra persona que no creó el hogar', () => {
    expect(canManageMember({ ...base, targetId: 'otra' })).toBe(true);
  });
  it('nadie a quien creó el hogar ni a sí mismo', () => {
    expect(canManageMember({ ...base, targetId: 'dueña' })).toBe(false);
    expect(canManageMember({ ...base, targetId: 'yo' })).toBe(false);
  });
  it('sin ser admin, a nadie', () => {
    expect(canManageMember({ ...base, admin: false, targetId: 'otra' })).toBe(false);
  });
});
