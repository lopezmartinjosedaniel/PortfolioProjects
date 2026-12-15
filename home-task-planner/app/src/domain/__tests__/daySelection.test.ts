import { EMPTY_SELECTION, formatRuns, tapDay, toRuns } from '../daySelection';

describe('marcar días de ausencia', () => {
  it('días sueltos: cada toque marca o quita', () => {
    let s = tapDay(EMPTY_SELECTION, '2027-01-09', 'days');
    s = tapDay(s, '2027-01-02', 'days');
    s = tapDay(s, '2027-01-05', 'days');
    expect(s.days).toEqual(['2027-01-02', '2027-01-05', '2027-01-09']);
    s = tapDay(s, '2027-01-05', 'days');
    expect(s).toEqual({ days: ['2027-01-02', '2027-01-09'], anchor: null });
  });

  it('del… al…: el segundo toque llena el tramo, en cualquier orden', () => {
    let s = tapDay(EMPTY_SELECTION, '2027-01-12', 'range');
    expect(s).toEqual({ days: ['2027-01-12'], anchor: '2027-01-12' });
    s = tapDay(s, '2027-01-10', 'range');
    expect(s).toEqual({ days: ['2027-01-10', '2027-01-11', '2027-01-12'], anchor: null });
    // Un tercer toque empieza otro tramo.
    expect(tapDay(s, '2027-02-01', 'range').anchor).toBe('2027-02-01');
    // El mismo día dos veces: un día.
    const one = tapDay(tapDay(EMPTY_SELECTION, '2027-03-03', 'range'), '2027-03-03', 'range');
    expect(one.days).toEqual(['2027-03-03']);
  });

  it('junta los días en tramos, también entre meses', () => {
    const runs = toRuns(['2027-01-31', '2027-01-02', '2027-02-01', '2027-01-05', '2027-01-02']);
    expect(runs).toEqual([
      { startDate: '2027-01-02', endDate: '2027-01-02' },
      { startDate: '2027-01-05', endDate: '2027-01-05' },
      { startDate: '2027-01-31', endDate: '2027-02-01' },
    ]);
    expect(formatRuns(runs)).toBe('2 ene, 5 ene y 31 ene – 1 feb');
    expect(formatRuns(toRuns(['2027-01-09', '2027-01-10', '2027-01-11']))).toBe('9–11 ene');
    expect(formatRuns([])).toBe('');
  });
});
