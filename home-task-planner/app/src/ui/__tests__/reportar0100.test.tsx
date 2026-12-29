import { fireEvent, render, screen } from '@testing-library/react-native';

import Reportar from '@/app/reportar';
import { recordScreen, resetScreenTrailForTests } from '@/lib/screenTrail';

const mockSend = jest.fn();
jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() } }));
jest.mock('@/db/hooks', () => ({
  useHousehold: () => ({ household: { id: 'h1' } }),
  useMascotOn: () => false,
}));
jest.mock('@/lib/feedback', () => ({
  feedbackAvailable: true,
  deviceBasics: () => ({ app: '0.100.0', os: '15', model: 'Google Pixel 8', platform: 'android' }),
  sendFeedback: (...a: unknown[]) => mockSend(...a),
}));

describe('Reportar un error (0.100)', () => {
  beforeEach(() => {
    mockSend.mockReset();
    mockSend.mockResolvedValue('sent');
    resetScreenTrailForTests();
  });

  it('viene con la pantalla de antes y el dispositivo, y solo pide qué falla', async () => {
    recordScreen('/hoy');
    recordScreen('/tarea/[id]');
    recordScreen('/reportar');
    await render(<Reportar />);
    expect(
      screen.getByRole('button', { name: 'Ficha de tarea' }).props.accessibilityState,
    ).toMatchObject({
      selected: true,
    });
    expect(screen.getByText('Android 15 · Google Pixel 8')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Enviar' }).props.accessibilityState).toMatchObject({
      disabled: true,
    });
    await fireEvent.changeText(screen.getByLabelText('¿Qué falla?'), 'No se tacha');
    await fireEvent.press(screen.getByText('No hizo nada'));
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar' }));
    expect(mockSend).toHaveBeenCalledTimes(1);
    const sent = mockSend.mock.calls[0][0];
    expect(sent.kind).toBe('fallo');
    expect(sent.withTech).toBe(false);
    expect(sent.report).toMatchObject({
      where: 'Ficha de tarea',
      result: 'nada',
      platform: 'android',
    });
    expect(sent.body.startsWith('No se tacha\n')).toBe(true);
    expect(await screen.findByText('¡Gracias por avisar!')).toBeTruthy();
  });
});
