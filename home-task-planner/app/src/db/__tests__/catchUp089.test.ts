import { catchUp, previewCatchUp, skipsBetween, undoCatchUp } from '../skips';
import { lastDoneQuery, lastSkipQuery, roomsQuery, tasksQuery, doneOnQuery } from '../queries';
import { completeTask, createHousehold, getMe } from '../repo';
import { tasks } from '../schema';
import { buildTaskViews } from '../views';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const START = '2026-12-01';
const TODAY = '2026-12-28';

describe('ponerse al día (0.89, QA1)', () => {
  it('vuelve a su próxima vez sin contar como hecha ni salir en Estadísticas, y se deshace', () => {
    const db = createTestDb();
    createHousehold(db, {
      name: 'Casa',
      myName: 'Ana',
      roomTypes: ['cocina'],
      today: START,
      now: new Date('2026-12-01T10:00:00Z'),
    });
    const me = getMe(db)!;
    const id = db
      .select()
      .from(tasks)
      .all()
      .find((t) => t.title === 'Fregar los platos')!.id;
    completeTask(db, {
      taskId: id,
      memberId: me.id,
      today: START,
      now: new Date('2026-12-01T20:00:00Z'),
    });
    const view = () =>
      buildTaskViews({
        tasks: tasksQuery(db).all(),
        rooms: roomsQuery(db).all(),
        lastDone: lastDoneQuery(db).all(),
        skips: lastSkipQuery(db).all(),
        doneToday: doneOnQuery(db, TODAY).all(),
        today: TODAY,
      }).find((v) => v.id === id)!;
    const before = view();
    expect(before.status).toBe('overdue');
    const preview = previewCatchUp(db, [id], TODAY).get(id)!;
    expect(preview > TODAY).toBe(true);

    const undo = catchUp(db, {
      items: [{ taskId: id, due: before.due }],
      memberId: me.id,
      today: TODAY,
      now: new Date('2026-12-28T09:00:00Z'),
    });
    expect(view().due).toBe(preview);
    expect(view().lastDone).toBe(START);
    expect(skipsBetween(db, START, TODAY)).toEqual([]);

    undoCatchUp(db, undo, new Date('2026-12-28T09:01:00Z'));
    expect(view().due).toBe(before.due);
  });
});
