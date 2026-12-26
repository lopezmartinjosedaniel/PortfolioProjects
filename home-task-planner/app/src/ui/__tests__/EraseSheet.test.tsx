import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { forgetMe } from '@/lib/privacy';

import { EraseSheet, eraseConfirmed } from '../EraseSheet';
import { parseNotice } from '../NoticeCard';

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ router: { replace: (...a: unknown[]) => mockReplace(...a) } }));
jest.mock('@/lib/privacy', () => ({
  forgetMe: jest.fn(() => Promise.resolve()),
  deleteWholeHousehold: jest.fn(() => Promise.resolve()),
  householdOnServer: () => true,
  NOTICE_KEY: 'aviso.servidor',
  NOTICE_SEEN_KEY: 'aviso.visto',
}));
jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('@/db/hooks', () => ({ useLocalSetting: () => null }));
jest.mock('@/db/personalRepo', () => ({ setLocal: jest.fn() }));

describe('borrar mis datos (0.66)', () => {
  it('la confirmación no distingue mayúsculas ni espacios de más', () => {
    expect(eraseConfirmed(' borrar ', 'BORRAR')).toBe(true);
    expect(eraseConfirmed('borra', 'BORRAR')).toBe(false);
    expect(eraseConfirmed('casa de ana', 'Casa de Ana')).toBe(true);
  });

  it('solo borra tras escribir BORRAR, y vuelve a la bienvenida', async () => {
    const onClose = jest.fn();
    await render(
      <EraseSheet mode="me" householdName="Casa" onClose={onClose} onExport={jest.fn()} />,
    );
    expect(screen.getByText('¿Salir de «Casa» y borrar tus datos?')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Borrar mis datos' }));
    expect(forgetMe).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Escribe BORRAR'), 'BORRAR');
    await fireEvent.press(screen.getByRole('button', { name: 'Borrar mis datos' }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/bienvenida'));
    expect(forgetMe).toHaveBeenCalledTimes(1);
  });
});

describe('aviso de incidente (0.66)', () => {
  it('solo acepta avisos bien formados y enlaces https', () => {
    expect(parseNotice(null)).toBeNull();
    expect(parseNotice('no es json')).toBeNull();
    expect(parseNotice('{"id":"a"}')).toBeNull();
    expect(parseNotice('{"id":"a","title":"T","body":"B","url":"http://x"}')).toEqual({
      id: 'a',
      title: 'T',
      body: 'B',
      url: null,
    });
  });
});
