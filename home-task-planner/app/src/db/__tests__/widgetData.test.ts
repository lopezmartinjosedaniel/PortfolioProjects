import { addAbsence } from '../personalRepo';
import { completeTask, createHousehold, getMe } from '../repo';
import { members, tasks } from '../schema';
import { setTaskMode } from '../sharing';
import { widgetData } from '../widgetData';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const TODAY = '2026-12-09';
const NOW = new Date('2026-12-09T10:00:00Z');

function setup() {
  const db = createTestDb();
  createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: '2026-11-01',
    now: new Date('2026-11-01T10:00:00Z'),
  });
  return db;
}

describe('datos del widget', () => {
  it('sin hogar lo dice', () => {
    expect(widgetData(createTestDb(), TODAY)).toEqual({ kind: 'no-home' });
  });

  it('lista lo pendiente, vencidas primero, y cuenta lo hecho', () => {
    const db = setup();
    const before = widgetData(db, TODAY);
    if (before.kind !== 'ready') throw new Error('sin hogar');
    expect(before.pending.length).toBeGreaterThan(1);
    expect(before.pending[0].overdueDays).toBeGreaterThanOrEqual(
      before.pending[before.pending.length - 1].overdueDays,
    );
    const first = before.pending[0];
    completeTask(db, { taskId: first.id, memberId: getMe(db)!.id, today: TODAY, now: NOW });
    const after = widgetData(db, TODAY);
    if (after.kind !== 'ready') throw new Error('sin hogar');
    expect(after.pending.map((p) => p.id)).not.toContain(first.id);
    expect(after.doneToday).toBe(1);
  });

  it('en un hogar compartido no enseña lo de la otra persona', () => {
    const db = setup();
    const me = getMe(db)!;
    db.insert(members)
      .values({
        id: 'luis',
        householdId: me.householdId,
        name: 'Luis',
        color: '#3B5BA9',
        isMe: false,
        createdAt: '2026-11-01T00:00:00.000Z',
        updatedAt: NOW.toISOString(),
      })
      .run();
    const all = db.select().from(tasks).all();
    setTaskMode(db, all[0].id, 'fixed', 'luis', TODAY, NOW);
    const data = widgetData(db, TODAY);
    if (data.kind !== 'ready') throw new Error('sin hogar');
    expect(data.pending.map((p) => p.id)).not.toContain(all[0].id);
  });

  it('en vacaciones no hay nada pendiente', () => {
    const db = setup();
    addAbsence(db, {
      memberId: null,
      startDate: TODAY,
      endDate: '2026-12-12',
      today: TODAY,
      now: NOW,
    });
    expect(widgetData(db, TODAY)).toMatchObject({ kind: 'ready', pending: [], vacation: true });
  });
});
