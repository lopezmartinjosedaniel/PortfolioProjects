import { fireEvent, render, screen } from '@testing-library/react-native';

import Progreso from '@/app/progreso';
import Tu from '@/app/tu';

const mockPush = jest.fn();
jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('expo-router', () => ({
  router: { push: (...a: unknown[]) => mockPush(...a) },
  useFocusEffect: () => undefined,
}));
jest.mock('@/lib/useToday', () => ({ useToday: () => '2026-12-28' }));
jest.mock('@/ui/AchievementBadges', () => ({ AchievementBadges: () => null }));

describe('Hogar solo con personas (0.96, HG)', () => {
  beforeEach(() => mockPush.mockClear());

  it('«Lo tuyo» lleva a la rutina, las ausencias y las sugerencias', async () => {
    await render(<Tu />);
    await fireEvent.press(screen.getByText('Mi rutina y preferencias'));
    await fireEvent.press(screen.getByText('Ausencias y vacaciones'));
    await fireEvent.press(screen.getByText('Sugerencias'));
    expect(mockPush.mock.calls.map((c) => c[0])).toEqual(['/perfil', '/ausencias', '/sugerencias']);
  });

  it('Progreso reúne los resúmenes, las estadísticas y los logros', async () => {
    await render(<Progreso />);
    await fireEvent.press(screen.getByText('Resumen semanal'));
    await fireEvent.press(screen.getByText('Resumen del mes'));
    await fireEvent.press(screen.getByText('Estadísticas'));
    expect(screen.getByText('Logros del hogar')).toBeTruthy();
    expect(mockPush.mock.calls.map((c) => c[0])).toEqual([
      '/resumen',
      '/resumen-mes',
      '/estadisticas',
    ]);
  });
});
