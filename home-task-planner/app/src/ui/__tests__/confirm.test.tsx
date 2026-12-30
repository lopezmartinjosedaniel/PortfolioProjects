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

  it('un menú de varias opciones no lleva «Cancelar» y respeta el orden', async () => {
    const onImport = jest.fn();
    await render(<SheetHost />);
    await act(async () =>
      alertSheet('Más de la casa', undefined, [
        { text: 'Importar tareas', onPress: onImport },
        { text: 'Eliminadas hace poco' },
        { text: 'Cancelar', style: 'cancel' },
      ]),
    );
    expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(
      screen.getAllByText(/Importar tareas|Eliminadas hace poco/).map((t) => t.props.children),
    ).toEqual(['Importar tareas', 'Eliminadas hace poco']);
    await fireEvent.press(screen.getByRole('button', { name: 'Importar tareas' }));
    expect(onImport).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('header')).toBeNull();
  });

  it('si una opción borra, se queda «Cancelar»', async () => {
    await render(<SheetHost />);
    await act(async () =>
      alertSheet('Quitar «Lavadora»', undefined, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Dejar las tareas' },
        { text: 'Quitar también las tareas', style: 'destructive' },
      ]),
    );
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeOnTheScreen();
  });
});
