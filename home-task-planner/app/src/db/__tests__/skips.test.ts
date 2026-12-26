import { createTestDb } from '@/test/testDb';

import { roomsQuery } from '../queries';
import { completeTask, createHousehold, createTask, getMe } from '../repo';
import { nextDueOf, skipsBetween, skipTask, undoSkip } from '../skips';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

// El 14 de diciembre de 2026 es lunes.
const NOW = new Date('2026-12-14T10:00:00Z');
const TODAY = '2026-12-14';

function setup() {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: TODAY,
    now: NOW,
  });
  const me = getMe(db)!;
  const roomId = roomsQuery(db).all()[0].id;
  const base = { householdId, roomId, intensity: 1 as const, today: TODAY, now: NOW };
  return { db, me, base };
}

describe('eliminar tarea de hoy', () => {
  it('cada N días: vuelve N días después de hoy y no cuenta como hecha', () => {
    const { db, me, base } = setup();
    const id = createTask(db, { ...base, title: 'Fregar el suelo', frequencyDays: 7 });
    expect(nextDueOf(db, id, TODAY)).toBe(TODAY);
    const undo = skipTask(db, {
      taskId: id,
      memberId: me.id,
      today: TODAY,
      due: TODAY,
      reason: 'no_time',
      now: NOW,
    });
    expect(nextDueOf(db, id, TODAY)).toBe('2026-12-21');
    expect(skipsBetween(db, TODAY, TODAY)).toEqual([
      { taskId: id, title: 'Fregar el suelo', reason: 'no_time', note: null, day: TODAY },
    ]);
    // Deshacer la devuelve a hoy y deja de contar en Estadísticas.
    undoSkip(db, undo, NOW);
    expect(nextDueOf(db, id, TODAY)).toBe(TODAY);
    expect(skipsBetween(db, TODAY, TODAY)).toEqual([]);
  });

  it('días concretos: vuelve el siguiente día que toca', () => {
    const { db, me, base } = setup();
    const id = createTask(db, {
      ...base,
      title: 'Sacar la basura',
      frequencyDays: 1,
      recurrence: 'w:0,3',
    });
    expect(nextDueOf(db, id, TODAY)).toBe(TODAY);
    skipTask(db, {
      taskId: id,
      memberId: me.id,
      today: TODAY,
      due: TODAY,
      reason: 'not_needed',
      now: NOW,
    });
    // Lunes quitada → jueves.
    expect(nextDueOf(db, id, TODAY)).toBe('2026-12-17');
  });

  it('hacerla después manda sobre la eliminada; la nota solo vale con «Otra»', () => {
    const { db, me, base } = setup();
    const id = createTask(db, { ...base, title: 'Regar', frequencyDays: 3 });
    skipTask(db, {
      taskId: id,
      memberId: me.id,
      today: '2026-12-10',
      due: '2026-12-10',
      reason: 'not_needed',
      note: 'no se guarda',
      now: NOW,
    });
    completeTask(db, { taskId: id, memberId: me.id, today: TODAY, now: NOW });
    expect(nextDueOf(db, id, TODAY)).toBe('2026-12-17');
    expect(skipsBetween(db, '2026-12-01', TODAY)[0].note).toBeNull();
    skipTask(db, {
      taskId: id,
      memberId: me.id,
      today: TODAY,
      due: TODAY,
      reason: 'other',
      note: '  Está en obras  ',
      now: NOW,
    });
    expect(skipsBetween(db, TODAY, TODAY)[0].note).toBe('Está en obras');
  });

  it('una tarea de una vez no se puede eliminar de hoy', () => {
    const { db, me, base } = setup();
    const id = createTask(db, { ...base, title: 'Llamar', frequencyDays: 7, oneOff: true });
    expect(() =>
      skipTask(db, {
        taskId: id,
        memberId: me.id,
        today: TODAY,
        due: TODAY,
        reason: 'no_time',
        now: NOW,
      }),
    ).toThrow();
  });
});
