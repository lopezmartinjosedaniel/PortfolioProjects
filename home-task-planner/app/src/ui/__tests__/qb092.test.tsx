import { fireEvent, render, screen } from '@testing-library/react-native';

import type { TaskView } from '@/db/views';
import { groupToday } from '@/db/todaySort';

import { bulkMessage } from '../BulkBar';
import { RoomTaskList } from '../RoomTaskList';
import { TaskRow } from '../TaskRow';

jest.mock('@/db/client', () => ({ db: {} }));

const TODAY = '2026-12-16';
const task = (id: string, title: string, extra: Partial<TaskView> = {}): TaskView =>
  ({
    id,
    title,
    roomId: 'r1',
    roomName: 'Baño',
    frequencyDays: 7,
    intensity: 2,
    estMinutes: 30,
    lastDone: '2026-12-10',
    due: '2026-12-16',
    status: 'today',
    overdueDays: 0,
    urgency: 1,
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
    afterTaskId: null,
    afterDays: 0,
    afterTitle: null,
    waiting: false,
    recurrence: null,
    oneOff: false,
    dayPart: null,
    wholeHouse: false,
    perRoomMinutes: 30,
    ...extra,
  }) as TaskView;

describe('0.92 · QB1, QB3 y QB4 en pantalla', () => {
  it('«Mi orden» respeta el orden guardado', () => {
    const groups = groupToday(
      [task('a', 'A')],
      [task('b', 'B'), task('c', 'C')],
      'manual',
      [],
      null,
      ['c', 'a'],
    );
    expect(groups[0].items.map((t) => t.id)).toEqual(['c', 'a', 'b']);
  });

  it('en lo hecho por otra persona sale «Gracias» y se puede quitar', async () => {
    const onPress = jest.fn();
    const done = task('t', 'Fregar', { doneTodayId: 'c1', doneTodayBy: ['luis'] });
    const { rerender } = await render(
      <TaskRow
        task={done}
        onToggle={() => undefined}
        thanks={{ on: false, name: 'Luis', onPress }}
      />,
    );
    await fireEvent.press(
      screen.getByRole('button', { name: 'Dar las gracias a Luis por Fregar' }),
    );
    expect(onPress).toHaveBeenCalled();
    await rerender(
      <TaskRow
        task={done}
        onToggle={() => undefined}
        thanks={{ on: true, name: 'Luis', onPress }}
      />,
    );
    expect(screen.getByRole('button', { name: 'Quitar las gracias a Luis' })).toBeTruthy();
    await rerender(<TaskRow task={done} onToggle={() => undefined} thanks={null} />);
    expect(screen.queryByText('Gracias')).toBeNull();
  });

  it('elegir varias: pulsación larga empieza y tocar elige o quita', async () => {
    const onSelect = jest.fn();
    const onOpen = jest.fn();
    const props = {
      rooms: [{ id: 'r1', name: 'Baño' }],
      tasks: [task('a', 'Limpiar el espejo'), task('b', 'Fregar el suelo')],
      today: TODAY,
      onOpen,
      onEdit: () => undefined,
      onAdd: () => undefined,
      onSelect,
    };
    const { rerender } = await render(<RoomTaskList {...props} selected={null} />);
    await fireEvent(screen.getAllByRole('button', { name: /Limpiar el espejo/ })[0], 'longPress');
    expect(onSelect).toHaveBeenCalledWith('a');
    await rerender(<RoomTaskList {...props} selected={['a']} />);
    const box = screen.getByRole('checkbox', { name: /Fregar el suelo/ });
    await fireEvent.press(box);
    expect(onSelect).toHaveBeenCalledWith('b');
    expect(onOpen).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Editar/ })).toBeNull();
  });

  it('dice cuántas cambiaron y cuántas no admitían el cambio', () => {
    expect(bulkMessage({ changed: 3, skipped: 0 })).toBe('3 tareas cambiadas');
    expect(bulkMessage({ changed: 2, skipped: 1 })).toBe(
      '2 tareas cambiadas; 1 tarea no admite este cambio',
    );
  });
});
