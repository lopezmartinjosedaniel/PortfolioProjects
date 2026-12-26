import { buildInbox, newNotices, noticeKey, type InboxRequest } from '../inbox';

const NOW = new Date('2026-12-09T10:00:00Z');
const req = (over: Partial<InboxRequest>): InboxRequest => ({
  id: 'r',
  taskId: 't',
  fromMemberId: 'ana',
  toMemberId: 'luis',
  status: 'open',
  createdAt: '2026-12-09T08:00:00.000Z',
  respondedAt: null,
  ...over,
});

describe('bandeja', () => {
  it('separa lo que me piden, lo que pedí y las respuestas, y cuenta lo no visto', () => {
    const requests = [
      req({ id: 'a', fromMemberId: 'luis', toMemberId: 'ana' }),
      req({ id: 'b' }),
      req({ id: 'c', status: 'accepted', respondedAt: '2026-12-09T09:00:00.000Z' }),
      req({ id: 'd', status: 'expired', respondedAt: '2026-12-08T09:00:00.000Z' }),
      req({ id: 'e', status: 'declined', respondedAt: '2026-11-01T09:00:00.000Z' }),
      req({ id: 'f', status: 'cancelled', respondedAt: '2026-12-09T09:00:00.000Z' }),
    ];
    const inbox = buildInbox(requests, 'ana', NOW, '2026-12-08T12:00:00.000Z');
    expect(inbox.incoming.map((r) => r.id)).toEqual(['a']);
    expect(inbox.outgoing.map((r) => r.id)).toEqual(['b']);
    expect(inbox.updates.map((r) => r.id)).toEqual(['c', 'd']);
    // «a» espera respuesta y «c» es nueva; «d» ya se vio.
    expect(inbox.unseen).toBe(2);
    expect(buildInbox(requests, 'ana', NOW, null).unseen).toBe(3);
  });
});

describe('avisos de la bandeja', () => {
  const inbox = buildInbox(
    [
      req({ id: 'a', fromMemberId: 'luis', toMemberId: 'ana' }),
      req({ id: 'c', status: 'accepted', respondedAt: '2026-12-09T09:00:00.000Z' }),
    ],
    'ana',
    NOW,
    null,
  );

  it('sin registro previo no avisa de nada', () => {
    expect(newNotices(inbox, null)).toEqual([]);
  });

  it('avisa solo de lo nuevo, y otra vez si la petición cambia de estado', () => {
    expect(newNotices(inbox, new Set(['a:open'])).map((r) => r.id)).toEqual(['c']);
    expect(newNotices(inbox, new Set(['a:open', 'c:open'])).map(noticeKey)).toEqual(['c:accepted']);
    expect(newNotices(inbox, new Set(['a:open', 'c:accepted']))).toEqual([]);
  });
});
