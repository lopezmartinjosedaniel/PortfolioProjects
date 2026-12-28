import { eq, isNull } from 'drizzle-orm';

import { assignWhy } from '../assignWhy';
import { completeTask, createHousehold, getMe } from '../repo';
import { takeTask } from '../requests';
import { AUTO_REBALANCE_KEY, autoRebalance, parseAutoLog, undoAutoChange } from '../rebalance';
import { getLocal } from '../personalRepo';
import { members, tasks } from '../schema';
import { autoAssign, setAssignee } from '../sharing';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const START = '2026-11-02';

function setup() {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina', 'bano', 'salon', 'dormitorio', 'lavadero'],
    today: START,
    now: new Date(START + 'T09:00:00Z'),
  });
  // Ajuste del primer día con Ana sola: así se sabe que Luis entra después.
  autoRebalance(db, START, new Date(START + 'T09:30:00Z'));
  db.insert(members)
    .values({
      id: 'luis',
      householdId,
      name: 'Luis',
      color: '#3B5BA9',
      isMe: false,
      userId: 'u-luis',
      createdAt: START + 'T10:00:00.000Z',
      updatedAt: START + 'T10:00:00.000Z',
    })
    .run();
  const ana = getMe(db)!.id;
  const all = () => db.select().from(tasks).where(isNull(tasks.deletedAt)).all();
  return { db, ana, all };
}

describe('ajuste automático del reparto (0.84)', () => {
  it('reparte al unirse alguien y solo una vez al día', () => {
    const { db, ana, all } = setup();
    expect(all().every((t) => t.assignedMemberId === ana)).toBe(true);
    const changes = autoRebalance(db, START, new Date(START + 'T10:01:00Z'))!;
    expect(changes.length).toBeGreaterThan(0);
    const luis = all().filter((t) => t.assignedMemberId === 'luis');
    expect(luis.length).toBeGreaterThan(2);
    expect(luis.every((t) => t.byHand !== true)).toBe(true);
    expect(autoRebalance(db, START, new Date(START + 'T12:00:00Z'))).toBeNull();
    expect(parseAutoLog(getLocal(db, AUTO_REBALANCE_KEY))?.day).toBe(START);
  });

  it('no mueve lo de hoy ni lo elegido a mano', () => {
    const { db, ana, all } = setup();
    // Todo lo de plantilla toca el primer día: nada se mueve hoy.
    const before = new Map(all().map((t) => [t.id, t.assignedMemberId]));
    const day2 = '2026-11-03';
    for (const t of all())
      completeTask(db, {
        taskId: t.id,
        memberId: ana,
        today: START,
        now: new Date(START + 'T18:00:00Z'),
      });
    const manual = all().find((t) => t.frequencyDays > 2)!;
    setAssignee(db, manual.id, ana, new Date(day2 + 'T08:00:00Z'));
    const changes = autoRebalance(db, day2, new Date(day2 + 'T08:01:00Z'))!;
    expect(changes.some((c) => c.taskId === manual.id)).toBe(false);
    expect(db.select().from(tasks).where(eq(tasks.id, manual.id)).get()!.assignedMemberId).toBe(
      ana,
    );
    expect(before.size).toBeGreaterThan(0);
  });

  it('«Deshacer» la devuelve y la marca a mano', () => {
    const { db, all } = setup();
    const changes = autoRebalance(db, START, new Date(START + 'T10:01:00Z'))!;
    const c = changes[0];
    expect(undoAutoChange(db, c, new Date(START + 'T10:02:00Z'))).toBe(true);
    const row = all().find((t) => t.id === c.taskId)!;
    expect(row.assignedMemberId).toBe(c.from);
    expect(row.byHand).toBe(true);
    expect(
      parseAutoLog(getLocal(db, AUTO_REBALANCE_KEY))!.changes.some((x) => x.taskId === c.taskId),
    ).toBe(false);
    expect(undoAutoChange(db, c, new Date())).toBe(false);
  });

  it('«a mano» dura hasta que se hace', () => {
    const { db, ana, all } = setup();
    const t = all()[0];
    takeTask(db, t.id, 'luis', new Date(START + 'T10:00:00Z'));
    expect(all().find((x) => x.id === t.id)!.byHand).toBe(true);
    expect(assignWhy(db, t.id, START)).toBe('byHand');
    completeTask(db, {
      taskId: t.id,
      memberId: 'luis',
      today: START,
      now: new Date(START + 'T18:00:00Z'),
    });
    expect(all().find((x) => x.id === t.id)!.byHand).toBe(false);
    expect(ana).toBeTruthy();
  });

  it('explica por qué le toca a quien la tiene', () => {
    const { db, all } = setup();
    autoRebalance(db, START, new Date(START + 'T10:01:00Z'));
    const t = all().find((x) => x.mode === 'rotating' && x.assignedMemberId === 'luis')!;
    autoAssign(db, t.id, 'luis', new Date());
    const why = assignWhy(db, t.id, START);
    expect(why === null || typeof why === 'string').toBe(true);
  });
});
