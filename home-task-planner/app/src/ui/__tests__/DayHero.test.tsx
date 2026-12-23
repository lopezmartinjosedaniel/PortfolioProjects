import { render, screen } from '@testing-library/react-native';

import { DayHero, dayHeroText } from '../DayHero';

describe('tarjeta del día en Hoy (0.57)', () => {
  it('lo que queda, cuántas y las vencidas', () => {
    expect(
      dayHeroText({ done: 3, total: 8, pendingMinutes: 45, pending: 5, overdue: 1 }),
    ).toMatchObject({ title: 'Quedan 45 min', detail: '5 tareas · 1 vencida' });
    expect(
      dayHeroText({ done: 0, total: 1, pendingMinutes: 10, pending: 1, overdue: 0 }).detail,
    ).toBe('1 tarea');
  });

  it('con todo hecho lo celebra', () => {
    expect(
      dayHeroText({ done: 4, total: 4, pendingMinutes: 0, pending: 0, overdue: 0 }),
    ).toMatchObject({ title: '¡Todo hecho!', detail: '4 de 4 hechas' });
  });

  it('la racha solo sale desde 2 días y se anuncia en la etiqueta', async () => {
    const props = { done: 1, total: 3, pendingMinutes: 20, pending: 2, overdue: 0 };
    const { rerender } = await render(<DayHero {...props} streak={1} />);
    expect(screen.queryByText(/Racha de/)).toBeNull();
    await rerender(<DayHero {...props} streak={12} />);
    expect(screen.getByText('Racha de 12 días')).toBeTruthy();
    expect(screen.getByLabelText('1 de 3 hechas. Quedan 20 min. Racha de 12 días')).toBeTruthy();
  });
});
