import { fireEvent, render, screen } from '@testing-library/react-native';

import type { TaskView } from '@/db/views';

import { RoomTaskList, whenLabel } from '../RoomTaskList';
import { ShareEditor, shareChanges, type ShareValue } from '../ShareEditor';

const TODAY = '2026-12-16';
const base: TaskView = {
  id: 't1',
  title: 'Limpiar el baño',
  roomId: 'r1',
  roomName: 'Baño',
  frequencyDays: 7,
  intensity: 2,
  estMinutes: 30,
  lastDone: '2026-12-10',
  due: '2026-12-17',
  status: 'upcoming',
  overdueDays: 0,
  urgency: 0.8,
  postponedUntil: null,
  doneTodayId: null,
  mode: 'rotating',
  assignedMemberId: null,
  doneTodayBy: [],
  fixedMemberId: null,
  startDate: '2026-12-01',
  pinnedDate: null,
  pinnedMinutes: null,
  openToAll: false,
  eligibleMemberIds: null,
  afterTaskId: null,
  afterDays: 0,
  afterTitle: null,
  waiting: false,
  recurrence: null,
  oneOff: false,
  dayPart: null,
  wholeHouse: false,
  perRoomMinutes: 30,
};

describe('Habitaciones en lista (0.45)', () => {
  it('cada habitación con todas sus tareas; abrir, editar y añadir', async () => {
    const onOpen = jest.fn();
    const onEdit = jest.fn();
    const onAdd = jest.fn();
    await render(
      <RoomTaskList
        rooms={[
          { id: 'r1', name: 'Baño' },
          { id: 'r2', name: 'Terraza' },
        ]}
        tasks={[
          base,
          {
            ...base,
            id: 't2',
            title: 'Espejo',
            due: '2026-12-14',
            status: 'overdue',
            overdueDays: 2,
          },
          { ...base, id: 't3', title: 'Toallas', doneTodayId: 'c1' },
        ]}
        today={TODAY}
        onOpen={onOpen}
        onEdit={onEdit}
        onAdd={onAdd}
      />,
    );
    expect(screen.getByText('3 tareas')).toBeTruthy();
    expect(screen.getByText('Sin tareas todavía.')).toBeTruthy();
    // Lo vencido primero; lo hecho hoy, al final.
    expect(
      screen.getAllByText(/^(Espejo|Limpiar el baño|Toallas)$/).map((n) => n.props.children),
    ).toEqual(['Espejo', 'Limpiar el baño', 'Toallas']);
    expect(screen.getByText('Vencida hace 2 días · Semanal · ~30 min')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /^Espejo\./ }));
    expect(onOpen).toHaveBeenCalledWith('t2');
    await fireEvent.press(screen.getByRole('button', { name: 'Editar «Limpiar el baño»' }));
    expect(onEdit).toHaveBeenCalledWith('t1');
    await fireEvent.press(screen.getByRole('button', { name: 'Añadir tarea en Terraza' }));
    expect(onAdd).toHaveBeenCalledWith('r2');
  });

  it('cuándo toca, en pocas palabras', () => {
    expect(whenLabel(base, TODAY)).toBe('Mañana');
    expect(whenLabel({ ...base, waiting: true }, TODAY)).toBe('Espera a otra');
    expect(whenLabel({ ...base, status: 'overdue', overdueDays: 1 }, TODAY)).toBe('Vencida ayer');
  });
});

describe('reparto en «Editar la tarea» (0.45)', () => {
  const people = [
    { id: 'd', name: 'Dani' },
    { id: 'm', name: 'María' },
  ];
  const rotating: ShareValue = { mode: 'rotating', fixedMemberId: null, assignedMemberId: 'd' };

  it('elige modo y, si rota, a quién le toca ahora', async () => {
    const onChange = jest.fn();
    const { rerender } = await render(
      <ShareEditor people={people} value={rotating} onChange={onChange} />,
    );
    await fireEvent.press(screen.getByText('Siempre María'));
    expect(onChange).toHaveBeenLastCalledWith({
      mode: 'fixed',
      fixedMemberId: 'm',
      assignedMemberId: 'm',
    });
    await fireEvent.press(screen.getByText('María'));
    expect(onChange).toHaveBeenLastCalledWith({ ...rotating, assignedMemberId: 'm' });
    await rerender(
      <ShareEditor people={people} value={{ ...rotating, mode: 'joint' }} onChange={onChange} />,
    );
    expect(screen.queryByText('María')).toBeNull();
  });

  it('con una sola persona no sale', async () => {
    await render(<ShareEditor people={[people[0]]} value={rotating} onChange={jest.fn()} />);
    expect(screen.queryByText('Reparto')).toBeNull();
  });

  it('solo guarda lo que cambia', () => {
    expect(shareChanges(rotating, rotating)).toEqual({
      mode: false,
      assignee: null,
      eligible: null,
    });
    expect(shareChanges(rotating, { ...rotating, assignedMemberId: 'm' })).toEqual({
      mode: false,
      assignee: 'm',
      eligible: null,
    });
    expect(
      shareChanges(rotating, { mode: 'fixed', fixedMemberId: 'm', assignedMemberId: 'm' }),
    ).toEqual({ mode: true, assignee: null, eligible: null });
  });
});
