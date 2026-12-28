import { addDays } from '@/domain/dates';
import { forecastTasks } from '@/domain/forecast';
import { toForecastTask } from '@/ui/calendar/model';
import { createTestDb } from '@/test/testDb';

import { roomsQuery } from '../queries';
import {
  completeTask,
  createHousehold,
  createTask,
  getMe,
  setTaskPaused,
  setTaskSeason,
} from '../repo';
import { buildTaskViews, todayLists } from '../views';
import { tasks, rooms } from '../schema';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const NOW = new Date('2026-11-02T10:00:00Z');
const TODAY = '2026-11-02';

function views(db: ReturnType<typeof createTestDb>, today = TODAY) {
  return buildTaskViews({
    tasks: db
      .select()
      .from(tasks)
      .all()
      .filter((t) => !t.deletedAt),
    rooms: db.select().from(rooms).all(),
    lastDone: [],
    doneToday: [],
    today,
  });
}

function setup() {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['salon'],
    today: '2026-09-01',
    now: new Date('2026-09-01T10:00:00Z'),
  });
  const roomId = roomsQuery(db).all()[0].id;
  const id = createTask(db, {
    householdId,
    roomId,
    title: 'Regar la terraza',
    frequencyDays: 2,
    intensity: 1,
    today: '2026-09-01',
    now: new Date('2026-09-01T10:00:00Z'),
  });
  return { db, id, me: getMe(db)!.id };
}

const occOf = (db: ReturnType<typeof createTestDb>, id: string, to: string) =>
  forecastTasks(views(db).map(toForecastTask), TODAY, to, TODAY).filter((o) => o.taskId === id);

describe('temporada y pausa (0.94, QC1)', () => {
  it('fuera de temporada no sale en Hoy ni en el calendario hasta abril', () => {
    const { db, id } = setup();
    expect(todayLists(views(db)).overdue.map((v) => v.id)).toContain(id);
    setTaskSeason(db, id, [4, 5, 6, 7, 8, 9], NOW);
    const v = views(db).find((x) => x.id === id)!;
    expect(v.offSeason).toBe(true);
    expect(v.due).toBe('2027-04-01');
    const lists = todayLists(views(db));
    expect([...lists.overdue, ...lists.today].map((x) => x.id)).not.toContain(id);
    expect(occOf(db, id, '2027-04-05').map((o) => o.date)).toEqual([
      '2027-04-01',
      '2027-04-03',
      '2027-04-05',
    ]);
  });

  it('en temporada las siguientes veces no se salen de ella', () => {
    const { db, id } = setup();
    setTaskSeason(db, id, [11], NOW);
    const occ = occOf(db, id, '2026-12-05');
    expect(occ.length).toBeGreaterThan(0);
    expect(occ.every((o) => o.date.startsWith('2026-11'))).toBe(true);
  });

  it('en pausa no toca; al reactivarla toca hoy, sin vencer', () => {
    const { db, id, me } = setup();
    completeTask(db, {
      taskId: id,
      memberId: me,
      today: '2026-09-01',
      now: new Date('2026-09-01T11:00:00Z'),
    });
    setTaskPaused(db, id, true, TODAY, NOW);
    expect(views(db).find((x) => x.id === id)!.paused).toBe(true);
    expect(occOf(db, id, addDays(TODAY, 30))).toEqual([]);
    setTaskPaused(db, id, false, TODAY, NOW);
    const v = views(db).find((x) => x.id === id)!;
    expect(v.paused).toBe(false);
    expect(v.status).not.toBe('overdue');
  });
});
