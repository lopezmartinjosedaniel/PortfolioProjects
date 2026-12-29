import { fireEvent, render, screen } from '@testing-library/react-native';

import type { TaskView } from '@/db/views';

import { rowA11yLabel, TaskRow, taskMeta } from '../TaskRow';

const task: TaskView = {
  id: 't1',
  title: 'Limpiar el baño',
  roomId: 'r1',
  roomName: 'Baño',
  frequencyDays: 7,
  intensity: 3,
  estMinutes: 45,
  lastDone: '2026-11-28',
  due: '2026-12-05',
  status: 'overdue',
  overdueDays: 2,
  urgency: 9 / 7,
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
  perRoomMinutes: 45,
};

describe('TaskRow', () => {
  it('TalkBack lee el nombre, el estado, los pasos y la nota, sin «~» ni «·»', () => {
    expect(rowA11yLabel(task, 'Se la has pedido a Luis', { done: 1, total: 3 })).toBe(
      'Limpiar el baño. Vencida hace 2 días, Baño. 1 de 3 pasos. Se la has pedido a Luis',
    );
    expect(
      rowA11yLabel({ ...task, status: 'upcoming', overdueDays: 0, pinnedDate: task.due }),
    ).toBe('Limpiar el baño. planificada. Baño, Semanal, unos 45 min');
    expect(rowA11yLabel({ ...task, doneTodayId: 'c1' }, null, { done: 3, total: 3 })).toBe(
      'Limpiar el baño. Baño, hecha hoy',
    );
  });

  it('las de días concretos muestran el patrón en vez de la frecuencia', () => {
    const meta = taskMeta({ ...task, status: 'upcoming', overdueDays: 0, recurrence: 'w:1,4' });
    expect(meta).toContain('Los martes y viernes');
  });

  it('muestra el retraso de una vencida', () => {
    expect(taskMeta(task)).toBe('Vencida hace 2 días · Baño');
    expect(taskMeta({ ...task, overdueDays: 1 })).toBe('Vencida ayer · Baño');
  });

  it('marca, aplaza y abre la tarea', async () => {
    const onToggle = jest.fn();
    const onPostpone = jest.fn();
    const onOpen = jest.fn();
    const onTimer = jest.fn();
    await render(
      <TaskRow
        task={task}
        onToggle={onToggle}
        onPostpone={onPostpone}
        onTimer={onTimer}
        onOpen={onOpen}
      />,
    );

    await fireEvent.press(
      screen.getByRole('checkbox', { name: 'Marcar como hecha: Limpiar el baño' }),
    );
    await fireEvent.press(screen.getByRole('button', { name: /^Limpiar el baño\./ }));
    // Cronómetro y aplazar, en el menú «⋯» (0.31).
    await fireEvent.press(screen.getByRole('button', { name: 'Más opciones de Limpiar el baño' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Aplazar' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Más opciones de Limpiar el baño' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Cronometrar' }));
    expect(screen.queryByRole('button', { name: 'Cronometrar' })).toBeNull();

    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onPostpone).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onTimer).toHaveBeenCalledTimes(1);
  });

  it('en una aplazada, «⋯» ofrece «Quitar aplazamiento» y «Cambiar el día» (0.51)', async () => {
    const onUnpostpone = jest.fn();
    const onPostpone = jest.fn();
    await render(
      <TaskRow
        task={{ ...task, status: 'upcoming', overdueDays: 0, postponedUntil: '2026-12-09' }}
        onToggle={jest.fn()}
        onPostpone={onPostpone}
        onUnpostpone={onUnpostpone}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Más opciones de Limpiar el baño' }));
    expect(screen.queryByRole('button', { name: 'Aplazar' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Quitar aplazamiento' }));
    expect(onUnpostpone).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Más opciones de Limpiar el baño' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Cambiar el día' }));
    expect(onPostpone).toHaveBeenCalledTimes(1);
  });

  it('con TalkBack, las acciones del gesto están en la fila', async () => {
    const onToggle = jest.fn();
    const onPostpone = jest.fn();
    await render(<TaskRow task={task} onToggle={onToggle} onPostpone={onPostpone} />);
    const body = screen.getByRole('button', { name: /^Limpiar el baño\./ });
    expect(body.props.accessibilityActions.map((a: { label: string }) => a.label)).toEqual([
      'Marcar como hecha',
      'Aplazar',
    ]);
    await fireEvent(body, 'accessibilityAction', { nativeEvent: { actionName: 'postpone' } });
    await fireEvent(body, 'accessibilityAction', { nativeEvent: { actionName: 'toggle' } });
    expect(onPostpone).toHaveBeenCalledTimes(1);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('una tarea hecha hoy no se puede aplazar ni cronometrar', async () => {
    await render(
      <TaskRow
        task={{ ...task, doneTodayId: 'c1' }}
        onToggle={jest.fn()}
        onPostpone={jest.fn()}
        onTimer={jest.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Más opciones de Limpiar el baño' })).toBeNull();
    expect(screen.getByRole('checkbox', { name: 'Deshacer: Limpiar el baño' })).toBeOnTheScreen();
  });

  it('una tarea de compra muestra el carrito además del menú', async () => {
    const onShop = jest.fn();
    await render(
      <TaskRow
        task={{ ...task, title: 'Compra' }}
        onToggle={jest.fn()}
        onPostpone={jest.fn()}
        onTimer={jest.fn()}
        onShop={onShop}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir la lista de la compra' }));
    expect(onShop).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Más opciones de Compra' })).toBeOnTheScreen();
  });
});

describe('priorizar en Hoy (0.101, lienzo 38)', () => {
  it('«Priorizar» es lo primero del menú y la priorizada lleva estrella', async () => {
    const onPriority = jest.fn();
    const { rerender } = await render(
      <TaskRow task={task} onToggle={() => {}} onPriority={onPriority} onOpen={() => {}} />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Más opciones de Limpiar el baño' }));
    const labels = screen
      .getAllByRole('button')
      .map((b) => b.props.accessibilityLabel as string)
      .filter((l) => ['Priorizar', 'Ver la tarea'].includes(l));
    expect(labels).toEqual(['Priorizar', 'Ver la tarea']);
    await fireEvent.press(screen.getByRole('button', { name: 'Priorizar' }));
    expect(onPriority).toHaveBeenCalled();
    await rerender(
      <TaskRow task={{ ...task, prioritized: true }} onToggle={() => {}} onPriority={onPriority} />,
    );
    expect(screen.getByLabelText('Priorizada')).toBeTruthy();
    expect(rowA11yLabel({ ...task, prioritized: true })).toMatch(/^Limpiar el baño\. priorizada/);
  });
});
