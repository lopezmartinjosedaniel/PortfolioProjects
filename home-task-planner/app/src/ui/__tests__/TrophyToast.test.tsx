import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { TrophyToast } from '../TrophyToast';
import { pushTrophies } from '../trophies';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

describe('aviso de trofeo', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('enseña los trofeos de uno en uno y al tocarlo abre los logros', async () => {
    await render(<TrophyToast />);
    expect(screen.queryByText(/Has conseguido/)).toBeNull();
    await act(async () =>
      pushTrophies([
        { key: 'a', tier: 'bronce', title: 'Todo hecho', description: 'Sin vencidas' },
        { key: 'b', tier: 'oro', title: 'Mes productivo', description: '50 tareas' },
      ]),
    );
    expect(screen.getByText('Has conseguido un trofeo de bronce')).toBeOnTheScreen();
    expect(screen.getByText('Todo hecho')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button'));
    expect(jest.requireMock('expo-router').router.push).toHaveBeenCalledWith('/logros');
    expect(screen.getByText('Has conseguido un trofeo de oro')).toBeOnTheScreen();
  });
});
