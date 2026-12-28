import { dayLoads, isFull } from '../busyDays';
import { planOverflow } from '../dayCap';
import { offerDeep, parseDeep, planDeep, planWeek } from '../deepClean';

const item = (key: string, minutes: number) => ({ key, title: key, minutes, roomId: 'r1' });

describe('limpieza a fondo (0.97, LF)', () => {
  it('reparte por semanas parejas y evita los días bloqueados', () => {
    const items = [item('a', 45), item('b', 40), item('c', 30), item('d', 30), item('e', 20)];
    const plan = planDeep(
      items,
      2,
      '2027-03-01',
      () => 0,
      (d) => d === '2027-03-01',
    );
    const week = (w: number) => plan.filter((p) => p.week === w).reduce((s, p) => s + p.minutes, 0);
    expect(Math.abs(week(1) - week(2))).toBeLessThanOrEqual(30);
    expect(plan.every((p) => p.date !== '2027-03-01')).toBe(true);
    expect(plan.every((p) => p.date >= '2027-03-01' && p.date <= '2027-03-14')).toBe(true);
  });

  it('dentro de la semana, al día con menos carga', () => {
    const load = (d: string) => (d === '2027-03-03' ? 0 : 100);
    const [p] = planDeep([item('a', 30)], 1, '2027-03-01', load);
    expect(p.date).toBe('2027-03-03');
  });

  it('lee el estado con cuidado y sabe en qué semana va', () => {
    expect(
      parseDeep('{"plan":{"start":"2027-03-01","weeks":4,"taskIds":["t1"]},"done":2}'),
    ).toEqual({
      plan: { start: '2027-03-01', weeks: 4, taskIds: ['t1'] },
      done: 2,
    });
    expect(parseDeep('{"plan":{"start":"zzzz","weeks":4,"taskIds":[]},"done":-1}')).toEqual({
      plan: null,
      done: 0,
    });
    expect(parseDeep('no es json').plan).toBeNull();
    expect(planWeek('2027-03-01', 4, '2027-03-07')).toBe(1);
    expect(planWeek('2027-03-01', 4, '2027-03-08')).toBe(2);
    expect(planWeek('2027-03-01', 4, '2027-05-01')).toBe(4);
  });

  it('se propone en marzo y octubre, sin plan y sin «Ahora no» de esa temporada', () => {
    const none = { plan: null, done: 0 };
    expect(offerDeep('2027-03-10', none, null)).toBe(true);
    expect(offerDeep('2027-03-10', none, '2027-03')).toBe(false);
    expect(offerDeep('2027-10-10', none, '2027-03')).toBe(true);
    expect(offerDeep('2027-06-10', none, null)).toBe(false);
    expect(
      offerDeep(
        '2027-03-10',
        { plan: { start: '2027-03-01', weeks: 2, taskIds: [] }, done: 0 },
        null,
      ),
    ).toBe(false);
  });
});

describe('días llenos (0.97, DL)', () => {
  const at = (h: number, m = 0) => new Date(2027, 2, 4, h, m);
  it('cuenta citas y minutos por día, sin el calendario de Hogarín', () => {
    const loads = dayLoads(
      [
        { calendarId: 'trabajo', startDate: at(9), endDate: at(11) },
        { calendarId: 'trabajo', startDate: at(12), endDate: at(13, 30) },
        { calendarId: 'hogarin', startDate: at(15), endDate: at(18) },
        { calendarId: 'personal', startDate: at(0), endDate: at(0), allDay: true },
      ],
      '2027-03-04',
      '2027-03-05',
      ['hogarin'],
    );
    expect(loads.get('2027-03-04')).toEqual({ events: 3, minutes: 210 });
    expect(isFull(loads.get('2027-03-04'))).toBe(true);
    expect(isFull(loads.get('2027-03-05'))).toBe(false);
  });

  it('«Pasar lo que sobra» no mueve nada a un día lleno', () => {
    const mine = [
      {
        id: 't1',
        title: 'Aspirar',
        estMinutes: 60,
        urgency: 0,
        due: '2027-03-04',
        frequencyDays: 7,
        status: 'today',
        recurrence: null,
      },
    ];
    const moves = planOverflow(
      mine as never,
      30,
      new Map(),
      '2027-03-04',
      (d) => d === '2027-03-05',
    );
    expect(moves.length).toBe(1);
    expect(moves[0].to).not.toBe('2027-03-05');
  });
});
