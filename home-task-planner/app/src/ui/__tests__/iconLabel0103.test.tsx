import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform, ToastAndroid } from 'react-native';

import { IconButton } from '../components';

describe('nombre de los botones de solo icono (0.103, UA4 A)', () => {
  it('mantener pulsado enseña su nombre en Android', async () => {
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    const show = jest.spyOn(ToastAndroid, 'show').mockImplementation(() => undefined);
    const onPress = jest.fn();
    await render(<IconButton icon="print-outline" label="Imprimir la semana" onPress={onPress} />);
    await fireEvent(screen.getByRole('button', { name: 'Imprimir la semana' }), 'longPress');
    expect(show).toHaveBeenCalledWith('Imprimir la semana', ToastAndroid.SHORT);
    expect(onPress).not.toHaveBeenCalled();
    show.mockRestore();
    Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
  });
});
