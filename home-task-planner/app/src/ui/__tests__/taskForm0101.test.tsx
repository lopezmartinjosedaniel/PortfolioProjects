import { fireEvent, render, screen } from '@testing-library/react-native';

import { TaskForm, type TaskFormValues } from '../TaskForm';

const base: TaskFormValues = {
  title: 'Hacer comida',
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
  minutes: 30,
  season: null,
};

const form = (initial: TaskFormValues, onSubmit = jest.fn()) =>
  render(
    <TaskForm
      initial={initial}
      rooms={[{ id: 'r1', name: 'Cocina' }]}
      submitLabel="Guardar cambios"
      onSubmit={onSubmit}
      chainOptions={[{ id: 't2', title: 'Poner la lavadora', roomName: 'Baño' }]}
    />,
  );

describe('Editar la tarea sin «Más opciones» (0.101, MO1–MO4)', () => {
  it('todo está a la vista en su sitio', async () => {
    await form(base);
    expect(screen.queryByText('Más opciones')).toBeNull();
    expect(screen.getByText('Días concretos')).toBeTruthy();
    expect(screen.getByText('Después de otra tarea')).toBeTruthy();
    expect(screen.getByText('Esfuerzo')).toBeTruthy();
    expect(screen.getByText('Alta')).toBeTruthy();
    expect(screen.getByLabelText('Duración estimada: 30 minutos')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Temporada: Todo el año. Cambiar' })).toBeTruthy();
    expect(screen.queryByText('ene')).toBeNull();
    expect(screen.queryByLabelText('Nuevo paso')).toBeNull();
  });

  it('«+ Añadir pasos» abre el editor y lo escrito se guarda', async () => {
    const onSubmit = jest.fn();
    await form(base, onSubmit);
    await fireEvent.press(screen.getByRole('button', { name: '+ Añadir pasos' }));
    await fireEvent.changeText(screen.getByLabelText('Nuevo paso'), 'Picar la cebolla');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(onSubmit.mock.calls[0][0].steps).toEqual([{ id: null, title: 'Picar la cebolla' }]);
  });

  it('con temporada o pasos puestos, se ven abiertos', async () => {
    await form({ ...base, season: [6, 7], steps: [{ id: 's1', title: 'Barrer' }] });
    expect(screen.getByText('jun')).toBeTruthy();
    expect(screen.getByLabelText('Paso 1')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '+ Añadir pasos' })).toBeNull();
  });
});
