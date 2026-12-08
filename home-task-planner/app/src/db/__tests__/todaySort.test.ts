import { groupToday, parseCollapsed, parseTodaySort, toggleCollapsed } from '../todaySort';
import type { TaskView } from '../views';

const t = (id: string, over: Partial<TaskView>): TaskView =>
  ({
    id,
    title: id,
    roomId: 'r1',
    roomName: 'Cocina',
    estMinutes: 10,
    intensity: 2,
    ...over,
  }) as TaskView;

const overdue = [t('a', { roomId: 'r2', roomName: 'Baño', estMinutes: 45, intensity: 3 })];
const today = [
  t('b', { estMinutes: 5, intensity: 1 }),
  t('c', { roomId: 'r2', roomName: 'Baño', estMinutes: 25, intensity: 2 }),
];

describe('ordenar Hoy', () => {
  it('por estado: vencidas y para hoy', () => {
    const g = groupToday(overdue, today, 'status');
    expect(g.map((x) => [x.title, x.items.map((i) => i.id)])).toEqual([
      ['Vencidas', ['a']],
      ['Para hoy', ['b', 'c']],
    ]);
    expect(groupToday([], today, 'status').map((x) => x.key)).toEqual(['today']);
  });

  it('por habitación, en el orden de Habitaciones y con las vencidas delante', () => {
    const g = groupToday(overdue, today, 'room', ['r1', 'r2']);
    expect(g.map((x) => [x.title, x.items.map((i) => i.id)])).toEqual([
      ['Cocina', ['b']],
      ['Baño', ['a', 'c']],
    ]);
  });

  it('por tiempo y por esfuerzo, de menos a más', () => {
    expect(groupToday(overdue, today, 'time')[0].items.map((i) => i.id)).toEqual(['b', 'c', 'a']);
    expect(groupToday(overdue, today, 'effort')[0].items.map((i) => i.id)).toEqual(['b', 'c', 'a']);
    expect(groupToday([], [], 'time')).toEqual([]);
  });

  it('lee y guarda los ajustes', () => {
    expect(parseTodaySort(null)).toBe('status');
    expect(parseTodaySort('room')).toBe('room');
    expect(parseTodaySort('raro')).toBe('status');
    expect(toggleCollapsed(null, 'done')).toBe('done');
    expect(parseCollapsed(toggleCollapsed('done', 'overdue'))).toEqual(
      new Set(['done', 'overdue']),
    );
    expect(toggleCollapsed('done', 'done')).toBeNull();
  });
});
