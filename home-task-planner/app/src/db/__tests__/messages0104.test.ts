// 0.104 · Mensajes del hogar (lienzo 43, CH0–CH10).
import { eq } from 'drizzle-orm';

import { createTestDb } from '@/test/testDb';

import {
  canDeleteMessage,
  chatDays,
  deleteMessage,
  messagesQuery,
  sendMessage,
  setChatDays,
} from '../messages';
import { createHousehold, getMe } from '../repo';
import { members, messages } from '../schema';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const NOW = new Date('2027-04-01T10:00:00Z');

function setup() {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: '2027-04-01',
    now: NOW,
  });
  db.insert(members)
    .values({
      id: 'sam',
      householdId,
      name: 'Sam',
      color: '#123456',
      isMe: false,
      createdAt: '2027-04-02T00:00:00.000Z',
      updatedAt: '2027-04-02T00:00:00.000Z',
    })
    .run();
  return { db, householdId, me: getMe(db)! };
}

describe('mensajes del hogar en el móvil', () => {
  it('están apagados de entrada y no se puede escribir', () => {
    const { db } = setup();
    expect(chatDays(db)).toBeNull();
    expect(() => sendMessage(db, 'Hola', null, NOW)).toThrow('apagados');
  });

  it('quien administra los enciende con un plazo y los apaga', () => {
    const { db } = setup();
    setChatDays(db, 90, NOW);
    expect(chatDays(db)).toBe(90);
    setChatDays(db, 365, NOW);
    expect(chatDays(db)).toBe(365);
    setChatDays(db, null, NOW);
    expect(chatDays(db)).toBeNull();
  });

  it('quien no administra no los enciende', () => {
    const { db, me } = setup();
    db.update(members).set({ isMe: false }).where(eq(members.id, me.id)).run();
    db.update(members).set({ isMe: true }).where(eq(members.id, 'sam')).run();
    expect(() => setChatDays(db, 90, NOW)).toThrow('administra');
  });

  it('escribe como una misma, con tarea opcional, y borra vaciando el texto', () => {
    const { db, me } = setup();
    setChatDays(db, 90, NOW);
    const id = sendMessage(db, '  ¿Quién baja la basura?  ', 't1', NOW);
    const row = db.select().from(messages).where(eq(messages.id, id)).get()!;
    expect(row).toMatchObject({ memberId: me.id, body: '¿Quién baja la basura?', taskId: 't1' });
    expect(() => sendMessage(db, '   ', null, NOW)).toThrow();
    deleteMessage(db, id, NOW);
    const gone = db.select().from(messages).where(eq(messages.id, id)).get()!;
    expect(gone).toMatchObject({ body: '', deletedBy: me.id });
    expect(gone.deletedAt).not.toBeNull();
    expect(messagesQuery(db).all()).toHaveLength(1);
  });

  it('quien administra oculta mensajes ajenos; el resto solo borra los suyos', () => {
    const { db, householdId, me } = setup();
    setChatDays(db, 90, NOW);
    const iso = NOW.toISOString();
    db.insert(messages)
      .values({
        id: 'm-sam',
        householdId,
        memberId: 'sam',
        body: 'Hola',
        createdAt: iso,
        updatedAt: iso,
      })
      .run();
    expect(canDeleteMessage(db, 'sam')).toBe(true);
    deleteMessage(db, 'm-sam', NOW);
    expect(db.select().from(messages).where(eq(messages.id, 'm-sam')).get()!.deletedBy).toBe(me.id);

    db.insert(messages)
      .values({
        id: 'm-ana',
        householdId,
        memberId: me.id,
        body: 'Mío',
        createdAt: iso,
        updatedAt: iso,
      })
      .run();
    db.update(members).set({ isMe: false }).where(eq(members.id, me.id)).run();
    db.update(members).set({ isMe: true }).where(eq(members.id, 'sam')).run();
    expect(canDeleteMessage(db, me.id)).toBe(false);
    expect(() => deleteMessage(db, 'm-ana', NOW)).toThrow('tus mensajes');
  });
});
