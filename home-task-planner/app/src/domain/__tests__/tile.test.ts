import { matchesTitle, pendingToday, tileText } from '../tile';

const v = (
  id: string,
  due: string,
  over: Partial<{ doneTodayId: string; waiting: boolean }> = {},
) => ({
  id,
  title: id,
  due,
  doneTodayId: over.doneTodayId ?? null,
  waiting: over.waiting ?? false,
});

describe('ficha de Ajustes rápidos (0.73)', () => {
  it('cuenta lo de hoy y lo vencido, primero lo más antiguo', () => {
    const list = [
      v('regar', '2026-12-24'),
      v('platos', '2026-12-23'),
      v('mañana', '2026-12-25'),
      v('hecha', '2026-12-24', { doneTodayId: 'c1' }),
      v('espera', '2026-12-24', { waiting: true }),
    ];
    expect(pendingToday(list, '2026-12-24').map((t) => t.id)).toEqual(['platos', 'regar']);
  });

  it('dice cuántas quedan', () => {
    expect(tileText(0)).toBe('Todo hecho hoy');
    expect(tileText(1)).toBe('Queda 1 hoy');
    expect(tileText(4)).toBe('Quedan 4 hoy');
  });

  it('busca sin tildes ni mayúsculas', () => {
    expect(matchesTitle('Limpiar el baño', 'BANO')).toBe(true);
    expect(matchesTitle('Limpiar el baño', '')).toBe(false);
    expect(matchesTitle('Regar', 'horno')).toBe(false);
  });
});
