import { parseDayCap, planOverflow, type CapTask } from '../dayCap';

const TODAY = '2026-12-28';
const t = (id: string, minutes: number, extra: Partial<CapTask> = {}): CapTask => ({
  id,
  title: id,
  estMinutes: minutes,
  urgency: 1,
  status: 'today',
  frequencyDays: 7,
  oneOff: false,
  pinnedDate: null,
  recurrence: null,
  afterTaskId: null,
  ...extra,
});

describe('día ligero (0.94, QC2)', () => {
  it('lee el tope', () => {
    expect(parseDayCap('60')).toBe(60);
    expect(parseDayCap('5')).toBeNull();
    expect(parseDayCap(null)).toBeNull();
  });

  it('no mueve nada si cabe en el tope', () => {
    expect(planOverflow([t('a', 30)], 60, new Map(), TODAY)).toEqual([]);
  });

  it('mueve lo que menos urge al día más ligero hasta quedar en el tope', () => {
    const load = new Map([
      ['2026-12-29', 50],
      ['2026-12-30', 10],
      ['2026-12-31', 40],
      ['2027-01-01', 30],
      ['2027-01-02', 60],
      ['2027-01-03', 60],
    ]);
    const moves = planOverflow(
      [
        t('horno', 45, { urgency: 0.5 }),
        t('platos', 15, { urgency: 2 }),
        t('aspirar', 50, { urgency: 0.8 }),
      ],
      60,
      load,
      TODAY,
    );
    expect(moves.map((m) => [m.id, m.to])).toEqual([
      ['horno', '2026-12-30'],
      ['aspirar', '2027-01-01'],
    ]);
  });

  it('no mueve vencidas, diarias, fijadas para hoy ni encadenadas', () => {
    const moves = planOverflow(
      [
        t('vencida', 60, { status: 'overdue' }),
        t('diaria', 60, { frequencyDays: 1 }),
        t('fijada', 60, { pinnedDate: TODAY }),
        t('cadena', 60, { afterTaskId: 'x' }),
      ],
      30,
      new Map(),
      TODAY,
    );
    expect(moves).toEqual([]);
  });
});
