import {
  authorName,
  cleanBody,
  deletedLabel,
  mentions,
  noticeText,
  parseChatDays,
  parseChatNotices,
  quietUntil,
  unreadMessages,
  wantsNotice,
  type ChatMessage,
} from '../chat';

const msg = (over: Partial<ChatMessage>): ChatMessage => ({
  id: 'x',
  memberId: 'ana',
  body: 'Hola',
  taskId: null,
  createdAt: '2027-04-01T10:00:00.000Z',
  deletedAt: null,
  deletedBy: null,
  ...over,
});

describe('mensajes del hogar', () => {
  it('limpia el texto y pone límites', () => {
    expect(cleanBody('  hola \r\n')).toBe('hola');
    expect(() => cleanBody('   ')).toThrow('Escribe algo');
    expect(() => cleanBody('a'.repeat(501))).toThrow('500');
    expect(cleanBody('a'.repeat(500))).toHaveLength(500);
  });

  it('lee los ajustes con valores seguros', () => {
    expect(parseChatNotices(null)).toBe('all');
    expect(parseChatNotices('mine')).toBe('mine');
    expect(parseChatNotices('raro')).toBe('all');
    expect(parseChatDays(90)).toBe(90);
    expect(parseChatDays(7)).toBeNull();
    expect(parseChatDays(null)).toBeNull();
  });

  it('distingue borrado y oculto', () => {
    expect(deletedLabel({ memberId: 'ana', deletedBy: 'ana' })).toBe('Mensaje borrado');
    expect(deletedLabel({ memberId: 'ana', deletedBy: 'sam' })).toBe(
      'Mensaje oculto por quien administra',
    );
  });

  it('quien salió del hogar no deja su nombre', () => {
    expect(authorName({ name: 'Leo', deletedAt: null })).toBe('Leo');
    expect(authorName({ name: 'Leo', deletedAt: '2027-01-01' })).toBe('Persona que salió');
    expect(authorName(undefined)).toBe('Persona que salió');
  });

  it('cuenta sin leer solo lo de otras personas y sin borrar', () => {
    const list = [
      msg({ id: '1', createdAt: '2027-04-01T09:00:00.000Z' }),
      msg({ id: '2' }),
      msg({ id: '3', memberId: 'sam' }),
      msg({ id: '4', deletedAt: '2027-04-01T11:00:00.000Z' }),
    ];
    expect(unreadMessages(list, 'sam', '2027-04-01T09:30:00.000Z').map((m) => m.id)).toEqual(['2']);
    expect(unreadMessages(list, 'sam', null)).toHaveLength(2);
  });

  it('encuentra el nombre como palabra, sin tildes ni mayúsculas', () => {
    expect(mentions('¿@mia bajas la basura?', 'Mía')).toBe(true);
    expect(mentions('Mía, ¿puedes?', 'Mía')).toBe(true);
    expect(mentions('Lo hizo Samuel', 'Sam')).toBe(false);
    expect(mentions('a', 'A')).toBe(false);
  });

  it('con «Solo lo mío» avisa si te nombran o es tu tarea', () => {
    const me = { name: 'Sam', taskIds: new Set(['t1']) };
    expect(wantsNotice(msg({}), 'all', me)).toBe(true);
    expect(wantsNotice(msg({}), 'off', me)).toBe(false);
    expect(wantsNotice(msg({}), 'mine', me)).toBe(false);
    expect(wantsNotice(msg({ body: 'Sam, ¿vienes?' }), 'mine', me)).toBe(true);
    expect(wantsNotice(msg({ taskId: 't1' }), 'mine', me)).toBe(true);
    expect(wantsNotice(msg({ taskId: 't2' }), 'mine', me)).toBe(false);
  });

  it('no avisa en las horas de sueño', () => {
    const at = (h: number, m = 0) => new Date(2027, 3, 1, h, m);
    // Duerme de 23:00 a 7:30.
    expect(quietUntil(at(12), 450, 1380)).toBeNull();
    expect(quietUntil(at(23, 30), 450, 1380)).toEqual(new Date(2027, 3, 2, 7, 30));
    expect(quietUntil(at(3), 450, 1380)).toEqual(new Date(2027, 3, 1, 7, 30));
    // Turno de noche: duerme de 9:00 a 16:00.
    expect(quietUntil(at(10), 960, 540)).toEqual(new Date(2027, 3, 1, 16, 0));
    expect(quietUntil(at(20), 960, 540)).toBeNull();
    expect(quietUntil(at(3), null, 1380)).toBeNull();
  });

  it('agrupa los avisos', () => {
    const name = (id: string) => ({ ana: 'Ana', sam: 'Sam', leo: 'Leo', mia: 'Mía' })[id] ?? '?';
    expect(noticeText([msg({ body: 'Hola' })], name)).toEqual({
      title: 'Ana en el hogar',
      body: 'Hola',
    });
    expect(noticeText([msg({ body: 'a'.repeat(200) })], name).body).toHaveLength(118);
    expect(noticeText([msg({}), msg({ memberId: 'sam' }), msg({})], name)).toEqual({
      title: '3 mensajes nuevos del hogar',
      body: 'Ana, Sam',
    });
    const four = ['ana', 'sam', 'leo', 'mia'].map((memberId) => msg({ memberId }));
    expect(noticeText(four, name).body).toBe('Ana, Sam y 2 más');
  });
});
