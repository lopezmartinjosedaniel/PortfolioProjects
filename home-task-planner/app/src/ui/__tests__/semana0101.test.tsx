import { fireEvent, render, screen } from '@testing-library/react-native';

import Calendario from '@/app/(tabs)/calendario';

const mockPush = jest.fn();
jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }));
jest.mock('@/lib/useToday', () => ({ useToday: () => '2026-12-29' }));
jest.mock('@/ui/useTip', () => ({ useTip: () => ({ show: false, dismiss: () => {} }) }));
jest.mock('@/db/personalRepo', () => ({ setLocal: () => {}, getLocal: () => null }));
jest.mock('@/db/hooks', () => ({
  useAbsences: () => [],
  useHistory: () => [],
  useHousehold: () => ({ household: { name: 'Casa' } }),
  useLocalSetting: () => null,
  useMascotOn: () => false,
  useMembers: () => [
    { id: 'a', name: 'Ana', color: '#2E7D5B' },
    { id: 's', name: 'Sam', color: '#3B5BA9' },
  ],
  useRoutineViews: () => [],
  useTaskViews: () => ({ views: [], roomViews: [] }),
}));

describe('resumen y totales en la vista Semana (0.101, lienzo 39)', () => {
  it('enseña el resumen del día, los totales de la semana y apunta una ausencia', async () => {
    await render(<Calendario />);
    expect(screen.getByText('Queda hoy')).toBeTruthy();
    expect(screen.getByText('Totales de la semana')).toBeTruthy();
    expect(screen.getAllByText('Hecho').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByText('Apuntar ausencia o vacaciones'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/ausencias',
      params: { day: '2026-12-29' },
    });
  });

  it('en un día pasado no ofrece apuntar ausencia', async () => {
    await render(<Calendario />);
    await fireEvent.press(screen.getByLabelText('Anterior'));
    expect(screen.queryByText('Apuntar ausencia o vacaciones')).toBeNull();
    expect(screen.getByText('Totales de la semana')).toBeTruthy();
  });
});
