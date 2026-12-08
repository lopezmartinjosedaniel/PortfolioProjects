import type { Occurrence } from '../forecast';
import type { HistoryRecord } from '../stats';
import { weeklyNoticeAt, weeklyNoticeText, weeklySummary } from '../weekly';

const rec = (over: Partial<HistoryRecord>): HistoryRecord => ({
  id: Math.random().toString(),
  taskId: 't',
  title: 'Fregar',
  roomName: 'Cocina',
  doneOn: '2026-12-08',
  completedAt: '2026-12-08T10:00:00.000Z',
  minutes: 10,
  timed: false,
  isJoint: false,
  memberIds: ['ana'],
  ...over,
});
const occ = (over: Partial<Occurrence>): Occurrence => ({
  taskId: 't',
  date: '2026-12-15',
  first: true,
  overdue: false,
  pinned: false,
  timeMinutes: null,
  estMinutes: 10,
  who: { kind: 'rotation' },
  ...over,
});

describe('resumen semanal', () => {
  // Semana del lunes 7 al domingo 13 de diciembre de 2026.
  const records = [
    rec({ minutes: 20 }),
    rec({ memberIds: ['luis'], minutes: 30, roomName: 'Baño' }),
    rec({ isJoint: true, memberIds: ['ana', 'luis'], minutes: 40, roomName: 'Salón' }),
    rec({ doneOn: '2026-12-13', minutes: 5 }),
    // Fuera de la semana: la anterior y la siguiente.
    rec({ doneOn: '2026-12-02', minutes: 60 }),
    rec({ doneOn: '2026-12-14', minutes: 99 }),
  ];
  const next = [
    occ({ who: { kind: 'member', memberId: 'ana' }, estMinutes: 15 }),
    occ({ who: { kind: 'joint' }, estMinutes: 20 }),
    occ({ estMinutes: 10 }),
  ];
  const s = weeklySummary(records, ['ana', 'luis'], '2026-12-07', next);

  it('cuenta lo hecho de lunes a domingo, por persona y juntos', () => {
    expect(s.weekEnd).toBe('2026-12-13');
    expect(s.done).toEqual({ count: 4, minutes: 95 });
    expect(s.previousMinutes).toBe(60);
    expect(s.people.map((p) => [p.id, p.count, p.minutes])).toEqual([
      ['ana', 3, 65],
      ['luis', 2, 70],
    ]);
    expect(s.joint).toEqual({ count: 1, minutes: 40 });
    expect(s.topRoom).toEqual({ name: 'Salón', minutes: 40 });
  });

  it('resume lo previsto para la semana siguiente', () => {
    expect(s.next.count).toBe(3);
    expect(s.next.minutes).toBe(45);
    expect(s.next.perMember.get('ana')).toBe(15);
    expect(s.next.joint).toBe(20);
    expect(s.next.rotation).toBe(10);
  });

  it('una semana sin nada', () => {
    const empty = weeklySummary([], ['ana'], '2026-12-07', []);
    expect(empty.done).toEqual({ count: 0, minutes: 0 });
    expect(empty.topRoom).toBeNull();
    expect(weeklyNoticeText(empty, new Map()).body).toContain('no se ha apuntado nada');
  });

  it('el texto del aviso nombra a cada persona en un hogar compartido', () => {
    const text = weeklyNoticeText(
      s,
      new Map([
        ['ana', 'Ana'],
        ['luis', 'Luis'],
      ]),
    );
    expect(text.body).toBe(
      '4 tareas hechas (95 min) · Ana 65 min, Luis 70 min. La próxima semana: 3 tareas, unos 45 min.',
    );
  });

  it('avisa el domingo a las 19:00, o el siguiente si ya ha pasado', () => {
    const tuesday = new Date(2026, 11, 8, 10, 0);
    expect(weeklyNoticeAt(tuesday)).toEqual(new Date(2026, 11, 13, 19, 0));
    const sundayLate = new Date(2026, 11, 13, 20, 0);
    expect(weeklyNoticeAt(sundayLate)).toEqual(new Date(2026, 11, 20, 19, 0));
    const sundayEarly = new Date(2026, 11, 13, 18, 59);
    expect(weeklyNoticeAt(sundayEarly)).toEqual(new Date(2026, 11, 13, 19, 0));
  });
});
