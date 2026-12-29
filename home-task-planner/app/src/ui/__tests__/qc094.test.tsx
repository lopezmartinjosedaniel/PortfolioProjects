import { fireEvent, render, screen } from '@testing-library/react-native';

import type { TaskView } from '@/db/views';

import { whenLabel } from '../RoomTaskList';
import { TaskForm, type TaskFormValues } from '../TaskForm';

jest.mock('@/db/client', () => ({ db: {} }));

const base = { id: 't', title: 'Regar la terraza', doneTodayId: null } as unknown as TaskView;

describe('0.94 · temporada y pausa en pantalla', () => {
  it('Casa dice si está en pausa o fuera de temporada', () => {
    expect(whenLabel({ ...base, paused: true } as TaskView, '2026-12-28')).toBe('En pausa');
    expect(
      whenLabel({ ...base, offSeason: true, season: [4, 5, 6] } as TaskView, '2026-12-28'),
    ).toBe('Fuera de temporada · vuelve en abril');
  });

  it('el formulario envía los meses elegidos', async () => {
    const onSubmit = jest.fn();
    const initial: TaskFormValues = {
      title: 'Regar la terraza',
      roomId: 'r1',
      frequencyDays: 2,
      intensity: 2,
      oneOff: false,
      date: null,
      afterTaskId: null,
      afterDays: 1,
      recurrence: null,
      steps: [],
      dayPart: null,
      wholeHouse: false,
      season: null,
    };
    await render(
      <TaskForm
        initial={initial}
        rooms={[{ id: 'r1', name: 'Terraza' }]}
        submitLabel="Guardar"
        onSubmit={onSubmit}
      />,
    );
    // 0.101 (MO3 A): una fila «Temporada · Todo el año ›» que se abre con los meses.
    await fireEvent.press(screen.getByRole('button', { name: 'Temporada: Todo el año. Cambiar' }));
    expect(screen.getByText(/Todo el año/)).toBeTruthy();
    for (const m of ['abr', 'may', 'jun']) await fireEvent.press(screen.getByText(m));
    expect(screen.getByText(/Solo toca de abril a junio/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    expect(onSubmit.mock.calls[0][0].season).toEqual([4, 5, 6]);
  });
});
