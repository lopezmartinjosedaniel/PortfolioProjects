import { fireEvent, render, screen } from '@testing-library/react-native';

import { SkipSheet } from '../SkipSheet';
import { SkipStats } from '../SkipStats';

describe('eliminar tarea', () => {
  it('pide un motivo y, con «Otra», deja escribir una línea', async () => {
    const onPick = jest.fn();
    await render(<SkipSheet title="Planchar" onPick={onPick} onClose={jest.fn()} />);
    const confirm = screen.getByRole('button', { name: 'Eliminar de hoy' });
    expect(confirm).toBeDisabled();
    await fireEvent.press(screen.getByRole('radio', { name: 'Otra' }));
    expect(screen.getByRole('radio', { name: 'Otra' })).toBeSelected();
    await fireEvent.changeText(screen.getByLabelText('Motivo (opcional)'), ' Está en obras ');
    await fireEvent.press(confirm);
    expect(onPick).toHaveBeenLastCalledWith('other', 'Está en obras');
    await fireEvent.press(screen.getByRole('radio', { name: 'No tengo tiempo' }));
    expect(screen.queryByLabelText('Motivo (opcional)')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Eliminar de hoy' }));
    expect(onPick).toHaveBeenLastCalledWith('no_time', null);
  });

  it('Estadísticas: motivo principal, tareas y consejo con su botón', async () => {
    const onEdit = jest.fn();
    const onReparto = jest.fn();
    const rec = (reason: 'no_time' | 'not_needed') => ({
      taskId: reason === 'no_time' ? 'p' : 'c',
      title: reason === 'no_time' ? 'Planchar' : 'Limpiar cristales',
      reason,
      note: null,
    });
    await render(
      <SkipStats
        records={[
          rec('not_needed'),
          rec('not_needed'),
          rec('no_time'),
          rec('no_time'),
          rec('no_time'),
        ]}
        onEdit={onEdit}
        onReparto={onReparto}
      />,
    );
    expect(screen.getByText(/5 eliminadas/)).toBeTruthy();
    expect(screen.getByLabelText('No tengo tiempo: 3 de 5')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Ver el reparto' }));
    expect(onReparto).toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Cambiar la tarea' }));
    expect(onEdit).toHaveBeenCalledWith('c');
  });

  it('sin eliminadas, explica dónde se hace', async () => {
    await render(<SkipStats records={[]} onEdit={jest.fn()} />);
    expect(screen.getByText(/menú «⋯»/)).toBeTruthy();
  });
});
