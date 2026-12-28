import { afterVacation } from '@/domain/absences';

import { hasSaneDates, isDay } from '../sanity';

describe('fechas que llegan de fuera (seguridad 0.90.3)', () => {
  it('solo acepta días AAAA-MM-DD razonables', () => {
    expect(isDay('2026-12-28')).toBe(true);
    for (const v of ['zzzz', '2026-12-3x', '9999-12-31', '2026-13-01', '2026-1-01', 20261228, ''])
      expect(isDay(v)).toBe(false);
    expect(hasSaneDates('absences', { start_date: '2026-12-01', end_date: 'zzzz' })).toBe(false);
    expect(hasSaneDates('tasks', { start_date: '2026-12-01', pinned_date: null })).toBe(true);
    expect(hasSaneDates('rooms', { name: 'zzzz' })).toBe(true);
  });

  it('unas vacaciones con el fin mal formado no cuelgan la app', () => {
    const bad = [{ memberId: null, startDate: '2026-12-01', endDate: 'zzzz' }] as never;
    expect(afterVacation(bad, '2026-12-28')).toBe('2026-12-28');
    const ok = [{ memberId: null, startDate: '2026-12-01', endDate: '2026-12-30' }] as never;
    expect(afterVacation(ok, '2026-12-28')).toBe('2026-12-31');
  });
});
