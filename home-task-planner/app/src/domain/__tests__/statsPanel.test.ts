import {
  changeLabel,
  effortShares,
  heatCells,
  insights,
  organizeShares,
  percentChange,
  periodRange,
} from '../statsPanel';
import type { HistoryRecord } from '../stats';
import { longestRun, yearCards, yearReview, yearReviewDue } from '../yearReview';

let n = 0;
const rec = (
  doneOn: string,
  minutes: number,
  extra: Partial<HistoryRecord> = {},
): HistoryRecord => ({
  id: `c${n++}`,
  taskId: 't1',
  title: 'Fregar',
  roomName: 'Cocina',
  doneOn,
  completedAt: `${doneOn}T10:00:00.000Z`,
  minutes,
  timed: false,
  isJoint: false,
  memberIds: ['a'],
  ...extra,
});

describe('periodos comparables (0.68)', () => {
  it('semana: últimos 7 días frente a los 7 anteriores', () => {
    expect(periodRange('week', '2026-12-24')).toMatchObject({
      from: '2026-12-18',
      prevFrom: '2026-12-11',
      prevTo: '2026-12-17',
    });
  });
  it('mes: del 1 a hoy frente a los mismos días del mes anterior', () => {
    expect(periodRange('month', '2026-03-31')).toMatchObject({
      from: '2026-03-01',
      prevFrom: '2026-02-01',
      prevTo: '2026-02-28',
      label: 'Marzo',
    });
  });
  it('año: hasta hoy frente al mismo tramo del año anterior', () => {
    expect(periodRange('year', '2028-02-29')).toMatchObject({
      from: '2028-01-01',
      prevTo: '2027-02-28',
      label: '2028',
    });
  });
  it('el cambio, con flecha', () => {
    expect(percentChange(112, 100)).toBe(12);
    expect(percentChange(5, 0)).toBeNull();
    expect(changeLabel(-4)).toBe('▼ 4 % frente a antes');
    expect(changeLabel(null)).toBeNull();
  });
});

describe('calendario de calor y frases', () => {
  it('un cuadro por día, con niveles de 0 a 5', () => {
    const cells = heatCells(
      [rec('2026-12-01', 100), rec('2026-12-02', 20)],
      '2026-12-01',
      '2026-12-03',
    );
    expect(cells.map((c) => c.level)).toEqual([5, 1, 0]);
  });
  it('día fuerte, habitación y cambio', () => {
    const now = [
      rec('2026-12-15', 60),
      rec('2026-12-16', 10, { roomName: 'Baño' }),
      rec('2026-12-17', 10),
    ];
    const before = [rec('2026-12-08', 20)];
    expect(insights(now, before, true)).toEqual([
      'El martes es cuando más hacéis: 60 min.',
      'Cocina se lleva el 88 % del tiempo.',
      '300 % más tiempo que en el periodo anterior.',
    ]);
    expect(insights([], [], false)).toEqual([]);
  });
});

describe('reparto por esfuerzo y organización', () => {
  it('esfuerzo: minutos × intensidad', () => {
    const s = effortShares(
      [
        rec('2026-12-01', 10, { intensity: 3 }),
        rec('2026-12-01', 10, { memberIds: ['b'], intensity: 1 }),
      ],
      ['a', 'b'],
    );
    expect(s.get('a')).toBeCloseTo(0.75);
  });
  it('organización: lo creado y pedido en el periodo', () => {
    const { shares, counts } = organizeShares(
      [
        { memberId: 'a', on: '2026-12-02' },
        { memberId: 'b', on: '2026-12-03' },
        { memberId: 'b', on: '2026-11-01' },
      ],
      '2026-12-01',
      '2026-12-31',
      ['a', 'b'],
    );
    expect(counts.get('b')).toBe(1);
    expect(shares.get('a')).toBe(0.5);
  });
});

describe('tu año en casa', () => {
  it('la racha más larga', () => {
    expect(longestRun(new Set(['2026-03-03', '2026-03-04', '2026-03-05', '2026-03-09']))).toEqual({
      days: 3,
      from: '2026-03-03',
      to: '2026-03-05',
    });
  });
  it('resume el año', () => {
    const r = yearReview(
      [
        rec('2026-01-01', 30),
        rec('2026-01-02', 30, { title: 'Basura', roomName: 'Entrada', memberIds: ['b'] }),
        rec('2026-01-02', 30),
        rec('2025-12-31', 999),
      ],
      2026,
      ['a', 'b'],
      '2026-01-02',
    );
    expect(r).toMatchObject({
      count: 3,
      minutes: 90,
      perDay: 45,
      topTasks: [
        { title: 'Fregar', count: 2 },
        { title: 'Basura', count: 1 },
      ],
    });
    expect(r.topRoom?.name).toBe('Cocina');
    expect(r.bestStreak?.days).toBe(2);
  });
  it('se anuncia del 20 de diciembre al 6 de enero', () => {
    expect(yearReviewDue('2026-12-24')).toBe(2026);
    expect(yearReviewDue('2027-01-06')).toBe(2026);
    expect(yearReviewDue('2027-01-07')).toBeNull();
  });
  it('las tarjetas: sin historial solo la portada; con historial, todas', () => {
    const ctx = {
      household: 'Casa',
      names: new Map([
        ['a', 'Dani'],
        ['b', 'María'],
      ]),
      achievements: 3,
      dayLabel: (d: string) => d,
      duration: (m: number) => `${m} min`,
    };
    expect(yearCards(yearReview([], 2026, ['a', 'b'], '2026-12-24'), ctx)).toHaveLength(1);
    const cards = yearCards(
      yearReview(
        [rec('2026-03-03', 30), rec('2026-03-04', 30, { memberIds: ['b'], roomName: 'Baño' })],
        2026,
        ['a', 'b'],
        '2026-12-24',
      ),
      ctx,
    );
    expect(cards.map((c) => c.key)).toEqual([
      'intro',
      'time',
      'star',
      'streak',
      'split',
      'room',
      'end',
    ]);
    expect(cards.find((c) => c.key === 'split')?.big).toBe('Muy parejo');
    expect(cards.at(-1)?.kicker).toBe('3 logros del hogar');
  });
});
