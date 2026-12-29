import { completeTask, createHousehold, getMe, setTaskPriority } from '../repo';
import { tasks } from '../schema';
import { groupToday, onlyPrioritized, parseTodaySort } from '../todaySort';
import { buildTaskViews, isPrioritized, type TaskView } from '../views';
import { createTestDb } from '@/test/testDb';
import { lastDoneQuery } from '../queries';
import { rooms } from '../schema';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const t = (id: string, prioritized = false): TaskView =>
  ({
    id,
    title: id,
    roomId: 'r',
    roomName: 'Cocina',
    estMinutes: 10,
    intensity: 2,
    prioritized,
  }) as TaskView;

describe('priorizar en Hoy (0.101, lienzo 38)', () => {
  it('el orden «Prioridad» separa priorizadas y el resto, manteniendo la urgencia', () => {
    expect(parseTodaySort('priority')).toBe('priority');
    const g = groupToday([t('a'), t('b', true)], [t('c', true), t('d')], 'priority');
    expect(g.map((x) => [x.title, x.items.map((i) => i.id)])).toEqual([
      ['Priorizadas', ['b', 'c']],
      ['El resto', ['a', 'd']],
    ]);
    // Sin priorizadas, solo «El resto».
    expect(groupToday([t('a')], [], 'priority').map((x) => x.key)).toEqual(['rest']);
  });

  it('«Solo las priorizadas» deja solo las marcadas', () => {
    expect(onlyPrioritized([t('a'), t('b', true)], true).map((x) => x.id)).toEqual(['b']);
    expect(onlyPrioritized([t('a'), t('b', true)], false)).toHaveLength(2);
  });

  it('sigue priorizada hasta que alguien la hace después', () => {
    expect(isPrioritized(null, null)).toBe(false);
    expect(isPrioritized('2026-12-07T10:00:00.000Z', null)).toBe(true);
    expect(isPrioritized('2026-12-07T10:00:00.000Z', '2026-12-06T09:00:00.000Z')).toBe(true);
    expect(isPrioritized('2026-12-07T10:00:00.000Z', '2026-12-07T11:00:00.000Z')).toBe(false);
  });

  it('se guarda en la tarea (para todo el hogar) y se quita al completarla', () => {
    const db = createTestDb();
    createHousehold(db, {
      name: 'Casa',
      myName: 'Ana',
      roomTypes: ['cocina'],
      today: '2026-12-07',
      now: new Date('2026-12-01T10:00:00Z'),
    });
    const me = getMe(db)!;
    const [task] = db.select().from(tasks).all();
    const view = () =>
      buildTaskViews({
        tasks: db.select().from(tasks).all(),
        rooms: db.select().from(rooms).all(),
        lastDone: lastDoneQuery(db).all(),
        doneToday: [],
        today: '2026-12-08',
      }).find((v) => v.id === task.id)!;
    setTaskPriority(db, task.id, true, new Date('2026-12-07T10:00:00Z'));
    expect(view().prioritized).toBe(true);
    completeTask(db, {
      taskId: task.id,
      memberId: me.id,
      today: '2026-12-07',
      now: new Date('2026-12-07T12:00:00Z'),
    });
    expect(view().prioritized).toBe(false);
    setTaskPriority(db, task.id, true, new Date('2026-12-07T13:00:00Z'));
    expect(view().prioritized).toBe(true);
    setTaskPriority(db, task.id, false, new Date('2026-12-07T14:00:00Z'));
    expect(view().prioritized).toBe(false);
  });
});
