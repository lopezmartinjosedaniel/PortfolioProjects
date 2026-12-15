import { fireEvent, render, screen } from '@testing-library/react-native';

import type { TaskView } from '@/db/views';

import { EmptyState } from '../components';
import { DoneCelebration } from '../DoneCelebration';
import { EXPRESSIONS, Mascot } from '../Mascot';
import { TaskRow } from '../TaskRow';

describe('Hogarín, la mascota', () => {
  it('dibuja todas las expresiones', async () => {
    await render(
      <>
        {EXPRESSIONS.map((e) => (
          <Mascot key={e} expression={e} blinks={false} />
        ))}
      </>,
    );
    expect(EXPRESSIONS).toHaveLength(7);
  });

  it('las listas vacías ofrecen qué hacer', async () => {
    const add = jest.fn();
    await render(
      <EmptyState
        mascot="thinking"
        title="Sin tareas"
        body="Esta habitación aún no tiene tareas."
        actions={[{ label: 'Añadir tarea', onPress: add }]}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Añadir tarea' }));
    expect(add).toHaveBeenCalledTimes(1);
  });

  it('celebra el día y la racha solo desde 2 días', async () => {
    const logros = jest.fn();
    await render(
      <DoneCelebration count={3} minutes={95} streak={4} mascot onAchievements={logros} />,
    );
    expect(screen.getByText('¡Todo hecho por hoy!')).toBeOnTheScreen();
    expect(screen.getByText('Hoy: 3 tareas, 1 h 35 min.')).toBeOnTheScreen();
    expect(screen.getByText('🔥 4 días seguidos al día')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Ver los logros' }));
    expect(logros).toHaveBeenCalledTimes(1);
    await render(
      <DoneCelebration count={1} minutes={0} streak={1} mascot={false} onAchievements={logros} />,
    );
    expect(screen.getByText('Hoy: 1 tarea.')).toBeOnTheScreen();
    expect(screen.queryByText(/días seguidos/)).toBeNull();
  });

  it('una tarea que se está marcando enseña el ✓ y no se puede volver a tocar', async () => {
    const onToggle = jest.fn();
    const task = {
      id: 't1',
      title: 'Fregar',
      roomName: 'Cocina',
      frequencyDays: 1,
      estMinutes: 10,
      status: 'today',
      overdueDays: 0,
      urgency: 1,
      doneTodayId: null,
      due: '2026-12-15',
      pinnedDate: null,
      pinnedMinutes: null,
      afterTitle: null,
      afterDays: 0,
      recurrence: null,
      oneOff: false,
    } as unknown as TaskView;
    await render(<TaskRow task={task} onToggle={onToggle} completing />);
    const box = screen.getByRole('checkbox', { name: 'Marcar como hecha: Fregar' });
    expect(box).toBeChecked();
    await fireEvent.press(box);
    expect(onToggle).not.toHaveBeenCalled();
  });
});
