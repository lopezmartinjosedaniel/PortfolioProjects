import { render, screen } from '@testing-library/react-native';

import type { TaskView } from '@/db/views';

import { resetCalmForTests } from '../calm';
import { TaskRow, taskMeta } from '../TaskRow';

jest.mock('@/db/client', () => ({ db: {} }));

const task = {
  id: 't1',
  title: 'Limpiar el baño',
  roomId: 'r1',
  roomName: 'Baño',
  frequencyDays: 7,
  intensity: 1,
  estMinutes: 20,
  lastDone: '2027-02-25',
  // 2027-03-04 es jueves; hoy, lunes 8.
  due: '2027-03-04',
  status: 'overdue',
  overdueDays: 4,
  urgency: 1.5,
  postponedUntil: null,
  doneTodayId: null,
  mode: 'rotating',
  assignedMemberId: null,
  doneTodayBy: [],
  fixedMemberId: null,
  startDate: '2027-01-01',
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
  perRoomMinutes: 20,
} as unknown as TaskView;

describe('modo calma en las filas (0.99, QE2)', () => {
  afterEach(() => resetCalmForTests(false));

  it('apagado: «Vencida hace 4 días» y la marca de vencida', async () => {
    expect(taskMeta(task)).toBe('Vencida hace 4 días · Baño');
    await render(<TaskRow task={task} onToggle={jest.fn()} onPostpone={jest.fn()} />);
    expect(screen.getByLabelText('Vencida')).toBeTruthy();
  });

  it('puesto: «Toca desde el jueves», sin «vencida»', async () => {
    resetCalmForTests(true);
    expect(taskMeta(task)).toBe('Toca desde el jueves · Baño');
    await render(<TaskRow task={task} onToggle={jest.fn()} onPostpone={jest.fn()} />);
    expect(screen.queryByLabelText('Vencida')).toBeNull();
    expect(screen.getByLabelText('De otro día')).toBeTruthy();
  });
});
