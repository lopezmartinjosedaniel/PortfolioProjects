import { fireEvent, render, screen } from '@testing-library/react-native';

import { CoachCard } from '../CoachCard';
import { QuickAdd } from '../QuickAdd';

const rooms = [
  { id: 'r1', name: 'Cocina' },
  { id: 'r2', name: 'Terraza' },
];

describe('QuickAdd', () => {
  it('enseña lo que ha entendido y crea la tarea', async () => {
    const onAdd = jest.fn();
    const onMore = jest.fn();
    await render(
      <QuickAdd
        rooms={rooms}
        defaultRoomId="r1"
        today="2026-12-15"
        onAdd={onAdd}
        onMore={onMore}
      />,
    );
    const input = screen.getByLabelText('Añadir tarea');
    await fireEvent.changeText(input, 'regar las plantas cada 3 días en la terraza');
    expect(screen.getByText('«Regar las plantas» · Cada 3 días · Terraza')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Añadir' }));
    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Regar las plantas', frequencyDays: 3, roomId: 'r2' }),
    );

    await fireEvent.changeText(input, 'limpiar horno');
    expect(screen.getByText('«Limpiar horno» · Semanal · Cocina')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Más opciones' }));
    expect(onMore).toHaveBeenCalledWith(expect.objectContaining({ roomId: 'r1' }));
  });
});

describe('CoachCard', () => {
  it('lleva a la acción y se cierra', async () => {
    const onAction = jest.fn();
    const onClose = jest.fn();
    await render(
      <CoachCard
        message={{
          expression: 'worried',
          text: 'Hay 3 pendientes de días atrás.',
          action: { label: 'Ver «Plantas»', taskId: 'b' },
        }}
        onAction={onAction}
        onClose={onClose}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Ver «Plantas»' }));
    await fireEvent.press(
      screen.getByRole('button', { name: 'Cerrar el mensaje de Hogarín hasta mañana' }),
    );
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
