import {
  diffEvents,
  eventSignature,
  eventTimes,
  parseStoredEvents,
  planCalendarEvents,
} from '../calendarSync';
import type { Occurrence } from '../forecast';

const occ = (o: Partial<Occurrence> & { taskId: string; date: string }): Occurrence => ({
  first: true,
  overdue: false,
  pinned: false,
  timeMinutes: null,
  estMinutes: 10,
  who: { kind: 'member', memberId: 'me' },
  ...o,
});
const info = new Map([
  [
    'lav',
    {
      title: 'Poner la lavadora',
      roomName: 'Lavadero',
      timeMinutes: 17 * 60 + 15,
      nextTitle: 'Tender la ropa',
    },
  ],
  ['pla', { title: 'Fregar los platos', roomName: 'Cocina', timeMinutes: null }],
  ['bañ', { title: 'Limpiar el baño', roomName: 'Baño', timeMinutes: null }],
]);

describe('calendario del móvil (0.81)', () => {
  const occurrences = [
    occ({ taskId: 'lav', date: '2026-12-27' }),
    occ({ taskId: 'pla', date: '2026-12-25', overdue: true, who: { kind: 'joint' } }),
    occ({ taskId: 'bañ', date: '2026-12-28', who: { kind: 'member', memberId: 'ana' } }),
    occ({ taskId: 'bañ', date: '2026-12-30', who: { kind: 'rotation' } }),
  ];

  it('solo las mías y las conjuntas en un hogar compartido; vencidas, hoy', () => {
    const ev = planCalendarEvents({
      occurrences,
      info,
      meId: 'me',
      shared: true,
      today: '2026-12-27',
    });
    expect(ev.map((e) => e.key)).toEqual(['lav:2026-12-27', 'pla:2026-12-27']);
    expect(ev[0].startMinutes).toBe(17 * 60 + 15);
    expect(ev[0].notes).toContain('Después va «Tender la ropa».');
    expect(ev[1].startMinutes).toBeNull();
    expect(ev[1].notes).toContain('entre todos');
  });

  it('en un hogar de una persona, todas', () => {
    const ev = planCalendarEvents({
      occurrences,
      info,
      meId: 'me',
      shared: false,
      today: '2026-12-27',
    });
    expect(ev).toHaveLength(4);
  });

  it('crea, actualiza y quita lo justo', () => {
    const [a, b] = planCalendarEvents({
      occurrences,
      info,
      meId: 'me',
      shared: true,
      today: '2026-12-27',
    });
    const stored = {
      [a.key]: { id: '1', sig: eventSignature(a) },
      [b.key]: { id: '2', sig: 'vieja' },
      'x:2026-12-20': { id: '3', sig: 's' },
    };
    const d = diffEvents([a, b], stored);
    expect(d.create).toEqual([]);
    expect(d.update.map((u) => u.id)).toEqual(['2']);
    expect(d.remove).toEqual([{ key: 'x:2026-12-20', id: '3' }]);
    expect(diffEvents([a], {}).create).toEqual([a]);
  });

  it('horas del evento', () => {
    const [a, b] = planCalendarEvents({
      occurrences,
      info,
      meId: 'me',
      shared: true,
      today: '2026-12-27',
    });
    const t = eventTimes(a);
    expect(t.allDay).toBe(false);
    expect(t.start.getHours()).toBe(17);
    expect((t.end.getTime() - t.start.getTime()) / 60000).toBe(10);
    expect(eventTimes(b).allDay).toBe(true);
    expect(parseStoredEvents('no json')).toEqual({});
  });
});
