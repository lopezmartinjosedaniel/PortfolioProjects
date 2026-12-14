import { eq } from 'drizzle-orm';

import { setAdmin } from '../admin';
import {
  addOfflineMember,
  completedBy,
  isOffline,
  offlineMemberIds,
  pendingOfflineIds,
} from '../offline';
import { completeTask, createHousehold, getMe } from '../repo';
import { completionMembers, members, tasks } from '../schema';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const TODAY = '2026-12-07';
const NOW = new Date('2026-12-07T10:00:00Z');

function setup() {
  const db = createTestDb();
  createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: TODAY,
    now: new Date('2026-11-01T10:00:00Z'),
  });
  return { db, ana: getMe(db)! };
}

const becomeMe = (db: ReturnType<typeof createTestDb>, id: string) => {
  db.update(members).set({ isMe: false }).run();
  db.update(members).set({ isMe: true }).where(eq(members.id, id)).run();
};

describe('personas sin móvil', () => {
  it('el admin añade a alguien sin móvil, que entra en el reparto', () => {
    const { db } = setup();
    const id = addOfflineMember(db, '  Abuela ', NOW);
    const row = db.select().from(members).where(eq(members.id, id)).get()!;
    expect(row).toMatchObject({ name: 'Abuela', isMe: false, userId: null });
    expect(row.color).not.toBe(getMe(db)!.color);
    expect(isOffline(row)).toBe(true);
    expect(offlineMemberIds(db)).toEqual(new Set([id]));
    // Queda pendiente de registrar en el servidor.
    expect(pendingOfflineIds(db)).toEqual([id]);
    expect(() => addOfflineMember(db, 'abuela', NOW)).toThrow('Ya hay alguien con ese nombre');
    expect(() => addOfflineMember(db, '  ', NOW)).toThrow('Escribe un nombre');
  });

  it('solo un admin puede añadirla', () => {
    const { db, ana } = setup();
    const luis = addOfflineMember(db, 'Luis', NOW);
    // Luis consigue móvil y entra; no es admin.
    db.update(members).set({ userId: 'usuario-luis' }).where(eq(members.id, luis)).run();
    becomeMe(db, luis);
    expect(() => addOfflineMember(db, 'Abuela', NOW)).toThrow('Solo un admin');
    becomeMe(db, ana.id);
    setAdmin(db, luis, true, NOW);
    becomeMe(db, luis);
    expect(() => addOfflineMember(db, 'Abuela', NOW)).not.toThrow();
  });

  it('lo suyo, marcado por un admin, cuenta para ella', () => {
    const { db, ana } = setup();
    const abuela = addOfflineMember(db, 'Abuela', NOW);
    const task = db.select().from(tasks).all()[0];
    db.update(tasks)
      .set({ assignedMemberId: abuela, mode: 'rotating' })
      .where(eq(tasks.id, task.id))
      .run();
    const by = completedBy(db, task.id, ana.id);
    expect(by).toBe(abuela);
    const id = completeTask(db, { taskId: task.id, memberId: by, today: TODAY, now: NOW });
    expect(
      db.select().from(completionMembers).where(eq(completionMembers.completionId, id)).all(),
    ).toEqual([{ completionId: id, memberId: abuela }]);
    // Lo de alguien con móvil, o si quien marca no es admin, cuenta para quien lo marca.
    const other = db.select().from(tasks).all()[1];
    db.update(tasks).set({ assignedMemberId: ana.id }).where(eq(tasks.id, other.id)).run();
    expect(completedBy(db, other.id, ana.id)).toBe(ana.id);
  });
});
