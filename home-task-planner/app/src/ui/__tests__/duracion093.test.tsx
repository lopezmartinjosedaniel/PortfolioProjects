import { fireEvent, render, screen } from '@testing-library/react-native';

import { estimateLabel } from '@/domain/typicalMinutes';

import { MinutesSheet } from '../MinutesSheet';
import { TaskForm, type TaskFormValues } from '../TaskForm';

jest.mock('@/db/client', () => ({ db: {} }));

describe('duración estimada a mano (0.93)', () => {
  it('la hoja guarda los minutos y ofrece «Que se calcule sola»', async () => {
    const onSave = jest.fn();
    const auto = jest.fn();
    await render(
      <MinutesSheet
        title="Fregar los platos"
        kicker="Duración estimada"
        initial={15}
        help="Vale hasta la próxima vez que la cronometres."
        extra={{ label: 'Que se calcule sola', onPress: auto }}
        onSave={onSave}
        onClose={() => undefined}
      />,
    );
    expect(screen.getByText('Vale hasta la próxima vez que la cronometres.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: '+5 minutos' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    expect(onSave).toHaveBeenCalledWith(20);
    await fireEvent.press(screen.getByRole('button', { name: 'Que se calcule sola' }));
    expect(auto).toHaveBeenCalled();
  });

  it('el formulario de editar envía la duración cambiada', async () => {
    const onSubmit = jest.fn();
    const initial: TaskFormValues = {
      title: 'Fregar los platos',
      roomId: 'r1',
      frequencyDays: 1,
      intensity: 2,
      oneOff: false,
      date: null,
      afterTaskId: null,
      afterDays: 1,
      recurrence: null,
      steps: [],
      dayPart: null,
      wholeHouse: false,
      minutes: 15,
    };
    await render(
      <TaskForm
        initial={initial}
        rooms={[{ id: 'r1', name: 'Cocina' }]}
        submitLabel="Guardar cambios"
        onSubmit={onSubmit}
      />,
    );
    await fireEvent.press(screen.getByText(/duración y pasos/));
    expect(screen.getByLabelText('Duración estimada: 15 minutos')).toBeTruthy();
    await fireEvent.press(screen.getByText('+5'));
    await fireEvent.press(screen.getByText('-1'));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(onSubmit.mock.calls[0][0].minutes).toBe(19);
  });

  it('la ficha dice cuándo es a mano', () => {
    expect(estimateLabel(25, 3, true)).toBe(
      '~25 min, puesta a mano. Se ajusta la próxima vez que lo cronometres.',
    );
    expect(estimateLabel(15, 0)).toContain('aproximado');
  });
});
