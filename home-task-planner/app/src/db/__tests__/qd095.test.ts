import { loadPlanInputs } from '@/background/snapshot';
import { parseTaskList } from '@/domain/importTasks';
import { MUTED_TASKS_KEY, toggleMuted } from '@/domain/mutedTasks';
import { buildReminderPlan } from '@/notifications/reminderPlan';
import { createTestDb } from '@/test/testDb';

import { importTasks, undoImport } from '../importTasks';
import { setLocal } from '../personalRepo';
import { roomsQuery } from '../queries';
import { createHousehold } from '../repo';
import { applyRhythm, planRhythm } from '../rhythm';
import { members, rooms, tasks } from '../schema';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));
jest.mock('@/db/client', () => ({ db: {} }));

const TODAY = '2026-12-28';
const NOW = new Date('2026-12-28T08:00:00Z');

function setup() {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['bano'],
    today: TODAY,
    now: NOW,
  });
  db.update(members)
    .set({ defaultReminderMinutes: 20 * 60 })
    .run();
  return { db, householdId };
}

const live = (db: ReturnType<typeof createTestDb>) =>
  db
    .select()
    .from(tasks)
    .all()
    .filter((t) => !t.deletedAt);

describe('0.95 · importar, ritmo y silenciar', () => {
  it('importa con habitaciones nuevas, minutos y nota, y se deshace', () => {
    const { db, householdId } = setup();
    const before = live(db).length;
    const roomList = roomsQuery(db).all();
    const { items } = parseTaskList(
      'Terraza: regar las plantas cada 3 días\nTerraza: barrer cada semana\nBaño: limpiar la mampara',
      TODAY,
      roomList,
      roomList[0].id,
    );
    const done = importTasks(db, items, householdId, TODAY, NOW);
    expect(done.taskIds).toHaveLength(3);
    expect(done.roomIds).toHaveLength(1);
    const terraza = db
      .select()
      .from(rooms)
      .all()
      .find((r) => r.name === 'Terraza')!;
    expect(terraza.type).toBe('terraza');
    expect(
      live(db)
        .filter((t) => t.roomId === terraza.id)
        .map((t) => t.frequencyDays),
    ).toEqual([3, 7]);
    undoImport(db, done, NOW);
    expect(live(db)).toHaveLength(before);
    expect(
      db
        .select()
        .from(rooms)
        .all()
        .find((r) => r.name === 'Terraza')!.deletedAt,
    ).not.toBeNull();
  });

  it('baja el ritmo y lo deshace', () => {
    const { db } = setup();
    const changes = planRhythm(db, null, 25);
    expect(changes.length).toBeGreaterThan(0);
    const undo = applyRhythm(db, changes, NOW);
    const first = live(db).find((t) => t.id === changes[0].id)!;
    expect(first.frequencyDays).toBe(changes[0].to);
    undo();
    expect(live(db).find((t) => t.id === changes[0].id)!.frequencyDays).toBe(changes[0].from);
  });

  it('una tarea silenciada no avisa en este móvil', () => {
    const { db } = setup();
    const plan = () => buildReminderPlan(loadPlanInputs(db, TODAY, NOW)!.reminders);
    const isTask = (k: string) => k === 'task' || k === 'group';
    expect(plan().some((r) => isTask(r.kind))).toBe(true);
    let muted: string | null = null;
    for (const task of live(db)) muted = toggleMuted(muted, task.id, true);
    setLocal(db, MUTED_TASKS_KEY, muted);
    expect(plan().some((r) => isTask(r.kind))).toBe(false);
  });
});
