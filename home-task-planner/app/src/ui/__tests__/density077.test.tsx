import { fireEvent, render, screen } from '@testing-library/react-native';

import type { TaskView } from '@/db/views';
import { groupByDay, parseDensity, shortDay } from '@/domain/density';

import { fabAway } from '../MascotFab';
import { SectionChips } from '../SectionChips';
import { CHECK_SIZE, compactMeta, TaskRow } from '../TaskRow';

const task: TaskView = {
  id: 't1',
  title: 'Llevar cosas al punto limpio',
  roomId: 'r1',
  roomName: 'Entrada y pasillo',
  frequencyDays: 0,
  intensity: 2,
  estMinutes: 45,
  lastDone: null,
  due: '2026-12-26',
  status: 'today',
  overdueDays: 0,
  urgency: 0.5,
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
  oneOff: true,
  dayPart: null,
  wholeHouse: false,
  perRoomMinutes: 45,
} as TaskView;

describe('tareas compactas (0.77)', () => {
  it('compacta es lo de partida; se guarda cómoda o mínima', () => {
    expect(parseDensity(null)).toBe('compacta');
    expect(parseDensity('raro')).toBe('compacta');
    expect(parseDensity('comoda')).toBe('comoda');
    expect(parseDensity('minima')).toBe('minima');
  });

  it('las aplazadas se agrupan por día, en orden y con el día corto', () => {
    const today = '2026-12-26';
    const g = groupByDay(
      [
        { id: 'a', postponedUntil: '2027-01-05' },
        { id: 'b', postponedUntil: '2026-12-27' },
        { id: 'c', postponedUntil: '2026-12-27' },
      ],
      today,
    );
    expect(g.map((d) => [d.label, d.items.length])).toEqual([
      ['Mañana', 2],
      ['5 ene', 1],
    ]);
    expect(shortDay('2026-12-29', today)).toMatch(/^El /);
  });

  it('la línea de datos compacta cabe: sin «~» y «puntual»', () => {
    expect(compactMeta(task)).toBe('Entrada y pasillo · puntual · 45 min');
  });

  it('compacta: con «…» desde 0.103 (UA2 A) y el menú también con una pulsación larga', async () => {
    await render(
      <TaskRow
        task={task}
        onToggle={jest.fn()}
        onPostpone={jest.fn()}
        onOpen={jest.fn()}
        density="compacta"
        note="Mañana"
      />,
    );
    expect(screen.getByRole('button', { name: /Más opciones/ })).toBeTruthy();
    expect(screen.getByText(/puntual/)).toBeTruthy();
    await fireEvent(
      screen.getAllByRole('button', { name: /^(?!Más opciones).*Llevar cosas/ })[0],
      'longPress',
    );
    expect(screen.getByRole('button', { name: 'Aplazar' })).toBeTruthy();
  });

  it('cómoda sigue con su «…»; mínima enseña los minutos en la misma línea', async () => {
    const { rerender } = await render(
      <TaskRow task={task} onToggle={jest.fn()} onPostpone={jest.fn()} />,
    );
    expect(screen.getByRole('button', { name: /Más opciones/ })).toBeTruthy();
    await rerender(
      <TaskRow task={task} onToggle={jest.fn()} onPostpone={jest.fn()} density="minima" />,
    );
    expect(screen.getByText('45 min')).toBeTruthy();
    expect(screen.queryByText(/Entrada y pasillo/)).toBeNull();
    expect(CHECK_SIZE.minima).toBeLessThan(CHECK_SIZE.comoda);
  });

  it('el orden y la cadena no añaden líneas en compacta ni mínima (0.105)', async () => {
    const order = { kind: 'order' as const, text: 'Después de «Aspirar el salón»' };
    const { rerender, toJSON } = await render(
      <TaskRow task={task} onToggle={jest.fn()} density="compacta" chain={order} />,
    );
    // Compacta: va al principio de la línea de datos, no en una píldora aparte.
    expect(screen.getByText(/Después de «Aspirar el salón» ·/)).toBeTruthy();
    expect(JSON.stringify(toJSON())).not.toContain('"name":"swap-vertical"');
    await rerender(<TaskRow task={task} onToggle={jest.fn()} density="minima" chain={order} />);
    // Mínima: sin texto (lo lee TalkBack).
    expect(screen.queryByText(/Después de/)).toBeNull();
    expect(screen.getByLabelText(/Después de «Aspirar el salón»/, { exact: false })).toBeTruthy();
    await rerender(<TaskRow task={task} onToggle={jest.fn()} density="comoda" chain={order} />);
    expect(
      screen.getByText('Después de «Aspirar el salón»', { includeHiddenElements: true }),
    ).toBeTruthy();
  });

  it('las secciones plegadas van en chips y se despliegan al tocarlas', async () => {
    const onOpen = jest.fn();
    await render(
      <SectionChips
        sections={[
          { key: 'overdue', title: 'Vencidas', count: 3, danger: true },
          { key: 'today', title: 'Para hoy', count: 4 },
        ]}
        onOpen={onOpen}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Para hoy, 4' }));
    expect(onOpen).toHaveBeenCalledWith('today');
  });

  it('Hogarín se aparta al bajar y vuelve al subir o arriba del todo', () => {
    expect(fabAway(100, 140, false)).toBe(true);
    expect(fabAway(140, 120, true)).toBe(false);
    expect(fabAway(140, 144, true)).toBe(true);
    expect(fabAway(100, 40, true)).toBe(false);
  });
});
