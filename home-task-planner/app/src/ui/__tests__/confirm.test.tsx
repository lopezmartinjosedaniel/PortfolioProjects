import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { alertSheet, confirmSheet, SheetHost } from '../confirm';

describe('hojas propias en lugar de Alert', () => {
  it('confirma, cancela y avisa con un solo botón', async () => {
    const onConfirm = jest.fn();
    await render(<SheetHost />);
    expect(screen.queryByRole('header')).toBeNull();

    await act(async () =>
      confirmSheet({ title: 'Eliminar tarea', confirm: 'Eliminar', danger: true, onConfirm }),
    );
    expect(screen.getByRole('header', { name: 'Eliminar tarea' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.queryByRole('header')).toBeNull();

    await act(async () =>
      alertSheet('Sacar del hogar', 'Su historial se conserva.', [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Sacar', style: 'destructive', onPress: onConfirm },
      ]),
    );
    expect(screen.getByText('Su historial se conserva.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Sacar' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    await act(async () => alertSheet('No se ha podido', 'Sin conexión'));
    await fireEvent.press(screen.getByRole('button', { name: 'Entendido' }));
    expect(screen.queryByText('Sin conexión')).toBeNull();
  });
});
