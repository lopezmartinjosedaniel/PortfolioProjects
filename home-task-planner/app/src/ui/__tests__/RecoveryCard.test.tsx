import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { RecoveryCard } from '../RecoveryCard';

const mockPrevent = jest.fn((_key?: string) => Promise.resolve());
const mockAllow = jest.fn((_key?: string) => Promise.resolve());
jest.mock('expo-screen-capture', () => ({
  preventScreenCaptureAsync: (key?: string) => mockPrevent(key),
  allowScreenCaptureAsync: (key?: string) => mockAllow(key),
}));
jest.mock('@/lib/secrets', () => ({
  ensureRecoveryCode: () => Promise.resolve('ABCDEFGHJKMNPQRSTVWX'),
  newRecoveryCode: jest.fn(),
}));
jest.mock('@/sync/manager', () => ({ syncNow: jest.fn(), isExtraDevice: () => false }));

describe('código de recuperación (0.72)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockPrevent.mockClear();
    mockAllow.mockClear();
  });
  afterEach(() => jest.useRealTimers());

  it('sin capturas mientras se ve y se tapa solo al minuto', async () => {
    await render(<RecoveryCard />);
    await act(async () => undefined);
    expect(mockPrevent).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar' }));
    expect(screen.getByLabelText('Código de recuperación')).toBeOnTheScreen();
    expect(mockPrevent).toHaveBeenCalledWith('codigo-recuperacion');
    await act(async () => {
      jest.advanceTimersByTime(60_000);
    });
    expect(screen.queryByLabelText('Código de recuperación')).toBeNull();
    expect(mockAllow).toHaveBeenCalledWith('codigo-recuperacion');
  });

  it('se tapa al salir de la app', async () => {
    const listeners: ((s: string) => void)[] = [];
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation((_t, fn) => {
      listeners.push(fn as (s: string) => void);
      return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
    await render(<RecoveryCard />);
    await act(async () => undefined);
    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar' }));
    expect(screen.getByLabelText('Código de recuperación')).toBeOnTheScreen();
    await act(async () => listeners.forEach((fn) => fn('background')));
    expect(screen.queryByLabelText('Código de recuperación')).toBeNull();
    spy.mockRestore();
  });
});
