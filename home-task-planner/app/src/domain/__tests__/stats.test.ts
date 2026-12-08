import {
  averagesBy,
  imbalance,
  jointSummary,
  onTimeRate,
  splitMinutes,
  streak,
  weeklyEvolution,
  type HistoryRecord,
} from '../stats';

let n = 0;
const rec = (patch: Partial<HistoryRecord>): HistoryRecord => ({
  id: `c${++n}`,
  taskId: 't',
  title: 'Fregar',
  roomName: 'Cocina',
  doneOn: '2026-12-08',
  completedAt: '2026-12-08T10:00:00Z',
  minutes: 10,
  timed: false,
  isJoint: false,
  memberIds: ['ana'],
  ...patch,
});

describe('estadísticas', () => {
  it('reparto: las conjuntas cuentan enteras para cada uno', () => {
    const s = splitMinutes(
      [
        rec({ minutes: 20 }),
        rec({ minutes: 10, memberIds: ['luis'] }),
        rec({ minutes: 30, isJoint: true, memberIds: ['ana', 'luis'] }),
      ],
      ['ana', 'luis'],
    );
    expect(s.perMember.get('ana')).toBe(50);
    expect(s.perMember.get('luis')).toBe(40);
    expect(s.individual.get('luis')).toBe(10);
    expect(s.joint).toBe(30);
    expect(s.share.get('ana')).toBeCloseTo(50 / 90);
  });

  it('«Ambos»: minutos, media y las más frecuentes', () => {
    const j = jointSummary([
      rec({ isJoint: true, title: 'Suelo', minutes: 40 }),
      rec({ isJoint: true, title: 'Suelo', minutes: 20 }),
      rec({ isJoint: true, title: 'Baño', minutes: 30 }),
      rec({ title: 'Platos' }),
    ]);
    expect(j).toMatchObject({ minutes: 90, count: 3, avgMinutes: 30 });
    expect(j.top[0]).toEqual({ title: 'Suelo', count: 2 });
  });

  it('medias por habitación, separando individual y juntos', () => {
    const rows = averagesBy(
      [
        rec({ minutes: 10 }),
        rec({ minutes: 20 }),
        rec({ minutes: 40, isJoint: true }),
        rec({ roomName: 'Baño', minutes: 5 }),
      ],
      (r) => r.roomName,
    );
    expect(rows[0]).toEqual({
      key: 'Cocina',
      individualAvg: 15,
      jointAvg: 40,
      count: 3,
      totalMinutes: 70,
    });
    expect(rows[1]).toMatchObject({ key: 'Baño', jointAvg: null });
  });

  it('racha: días seguidos con algo hecho; hoy aún vacío no la rompe', () => {
    const days = new Set(['2026-12-05', '2026-12-06', '2026-12-07']);
    expect(streak(days, '2026-12-08')).toBe(3);
    expect(streak(new Set([...days, '2026-12-08']), '2026-12-08')).toBe(4);
    expect(streak(days, '2026-12-09')).toBe(0);
  });

  it('a tiempo: hecha antes o el día que tocaba', () => {
    const tasks = [{ taskId: 't', startDate: '2026-12-01', frequencyDays: 3 }];
    // 01 (a tiempo) → toca 04; 06 (tarde) → toca 09; 08 (a tiempo).
    const records = ['2026-12-01', '2026-12-06', '2026-12-08'].map((doneOn) => ({
      taskId: 't',
      doneOn,
    }));
    expect(onTimeRate(tasks, records, '2026-12-01', '2026-12-31')).toBeCloseTo(2 / 3);
    expect(onTimeRate(tasks, records, '2026-12-07', '2026-12-31')).toBe(1);
    expect(onTimeRate(tasks, [], '2026-12-01', '2026-12-31')).toBeNull();
  });

  it('evolución por semanas, de la más antigua a la actual', () => {
    const weeks = weeklyEvolution(
      [
        rec({ doneOn: '2026-12-08', minutes: 10 }),
        rec({ doneOn: '2026-12-01', minutes: 30, isJoint: true, memberIds: ['ana', 'luis'] }),
        rec({ doneOn: '2026-10-01' }),
      ],
      ['ana', 'luis'],
      '2026-12-08',
      2,
    );
    expect(weeks.map((w) => w.weekStart)).toEqual(['2026-11-30', '2026-12-07']);
    expect(weeks[0].joint).toBe(30);
    expect(weeks[1].individual.get('ana')).toBe(10);
  });

  it('avisa del desequilibrio a partir de un 15 % de diferencia', () => {
    expect(
      imbalance(
        new Map([
          ['a', 100],
          ['b', 90],
        ]),
      ),
    ).toBeNull();
    expect(
      imbalance(
        new Map([
          ['a', 100],
          ['b', 80],
        ]),
      ),
    ).toBeCloseTo(0.2);
    expect(imbalance(new Map([['a', 100]]))).toBeNull();
  });
});
