import { FESTIVALS_KEY, FESTIVE_KEY, HOLIDAY_SOURCE_KEY } from '@/domain/festive';
import { MASCOT_KEY } from '@/domain/mascot';
import { BRING_SHORTCUT_KEY } from '@/domain/shopping';

import { addAbsence, setLocal } from '../personalRepo';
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
    expect(widgetData(createTestDb(), TODAY)).toEqual({
      kind: 'no-home',
      mascot: 'thinking',
      costume: null,
      color: 'verde',
    });
  });

  it('Hogarín se disfraza en fiestas, salvo con el ajuste apagado (0.47; 0.101)', () => {
    const db = createTestDb();
    // Sin elegir la Navidad, el 24 no es festivo en todas partes; el 1 de enero, sí.
    setLocal(db, HOLIDAY_SOURCE_KEY, 'off');
    expect(widgetData(db, '2026-12-24').costume).toBeNull();
    setLocal(db, HOLIDAY_SOURCE_KEY, null);
    expect(widgetData(db, '2027-01-01').costume).toBe('newYear');
    setLocal(db, FESTIVALS_KEY, 'christmas');
    expect(widgetData(db, '2026-12-24').costume).toBe('christmas');
    setLocal(db, FESTIVE_KEY, 'off');
    expect(widgetData(db, '2026-12-24').costume).toBeNull();
    setLocal(db, FESTIVE_KEY, null);
    setLocal(db, MASCOT_KEY, 'off');
    expect(widgetData(db, '2026-12-24').costume).toBeNull();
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
    expect(after.done).toEqual([
      expect.objectContaining({ id: first.id, status: 'done', completionId: expect.any(String) }),
    ]);
  });

  it('marca el estado de cada tarea y solo enseña lo hecho hoy', () => {
    const db = setup();
    const data = widgetData(db, TODAY);
    if (data.kind !== 'ready') throw new Error('sin hogar');
    for (const p of data.pending) {
      expect(p.status).toBe(p.overdueDays > 0 ? 'overdue' : 'pending');
    }
    const task = data.pending[0];
    const me = getMe(db)!;
    completeTask(db, { taskId: task.id, memberId: me.id, today: '2026-12-08', now: NOW });
    const next = widgetData(db, TODAY);
    if (next.kind !== 'ready') throw new Error('sin hogar');
    expect(next.done).toEqual([]);
  });

  it('señala las tareas de compra si el atajo a Bring! está activado', () => {
    const db = setup();
    db.update(tasks).set({ title: 'Hacer la compra' }).run();
    const data = widgetData(db, TODAY);
    if (data.kind !== 'ready') throw new Error('sin hogar');
    expect(data.pending.length).toBeGreaterThan(0);
    expect(data.pending.every((p) => p.shopping)).toBe(true);
    setLocal(db, BRING_SHORTCUT_KEY, 'off');
    const off = widgetData(db, TODAY);
    if (off.kind !== 'ready') throw new Error('sin hogar');
    expect(off.pending.every((p) => !p.shopping)).toBe(true);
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
    expect(widgetData(db, TODAY)).toMatchObject({
      kind: 'ready',
      pending: [],
      vacation: true,
      mascot: 'sleepy',
    });
    // Oculta en Ajustes: tampoco sale en el widget.
    setLocal(db, MASCOT_KEY, 'off');
    expect(widgetData(db, TODAY).mascot).toBeNull();
  });
});
