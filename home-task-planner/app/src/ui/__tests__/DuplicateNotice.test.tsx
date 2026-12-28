import { fireEvent, render, screen } from '@testing-library/react-native';

import { QuickAdd } from '../QuickAdd';
import { Snackbar } from '../Snackbar';

describe('avisos de la 0.37', () => {
  it('«Añadir tarea…» avisa si ya existe una parecida en esa habitación, sin bloquear', async () => {
    const onAdd = jest.fn();
    await render(
      <QuickAdd
        rooms={[{ id: 'r1', name: 'Cocina' }]}
        defaultRoomId="r1"
        today="2026-12-16"
        onAdd={onAdd}
        onMore={() => undefined}
        duplicateOf={(title) =>
          title.toLowerCase().includes('basura')
            ? { title: 'Sacar la basura', roomName: 'Cocina' }
            : null
        }
      />,
    );
    await fireEvent.changeText(screen.getByLabelText('Añadir tarea'), 'sacar basura');
    expect(screen.getByText('Ya existe «Sacar la basura» en Cocina.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Añadir' }));
    expect(onAdd).toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Añadir tarea'), 'regar');
    expect(screen.queryByText(/Ya existe/)).toBeNull();
  });

  it('el aviso de «hecha» deja cambiar quién la hizo', async () => {
    const change = jest.fn();
    const undo = jest.fn();
    await render(
      <Snackbar
        message="«Fregar» hecha por ti"
        action="Deshacer"
        onAction={undo}
        secondary={{ label: 'Cambiar', onPress: change }}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Cambiar' }));
    expect(change).toHaveBeenCalled();
    expect(undo).not.toHaveBeenCalled();
  });
});
