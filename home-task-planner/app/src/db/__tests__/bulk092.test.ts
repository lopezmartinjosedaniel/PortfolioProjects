import { bulkCategory, bulkDelete, bulkFrequency, bulkMode, bulkRoom } from '../bulk';
import { roomsQuery, tasksQuery } from '../queries';
import { createHousehold, createTask, updateTask } from '../repo';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const NOW = new Date('2026-12-07T10:00:00Z');
const TODAY = '2026-12-07';

function setup() {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina', 'bano'],
    today: TODAY,
    now: NOW,
  });
  const [r1, r2] = roomsQuery(db).all();
  const base = { householdId, roomId: r1.id, intensity: 1 as const, today: TODAY, now: NOW };
  const a = createTask(db, { ...base, title: 'Limpiar el baño', frequencyDays: 7 });
  const b = createTask(db, { ...base, title: 'Limpiar el espejo', frequencyDays: 7 });
  const c = createTask(db, { ...base, title: 'Tender', frequencyDays: 1 });
  updateTask(db, c, { after: { taskId: a, days: 0 } }, NOW);
  return { db, a, b, c, r1: r1.id, r2: r2.id };
}
const get = (db: ReturnType<typeof createTestDb>, id: string) =>
  tasksQuery(db)
    .all()
    .find((t) => t.id === id);

describe('cambiar varias tareas a la vez (0.92, QB3)', () => {
  it('la frecuencia cambia en las normales y se salta las encadenadas', () => {
    const { db, a, b, c } = setup();
    expect(bulkFrequency(db, [a, b, c], 14, NOW)).toEqual({ changed: 2, skipped: 1 });
    expect(get(db, a)?.frequencyDays).toBe(14);
    expect(get(db, b)?.frequencyDays).toBe(14);
    expect(() => bulkFrequency(db, [a], 0, NOW)).toThrow(RangeError);
  });

  it('tipo, habitación y reparto', () => {
    const { db, a, b, r2 } = setup();
    bulkCategory(db, [a, b], 'limpieza', NOW);
    expect(get(db, a)?.category).toBe('limpieza');
    expect(bulkRoom(db, [a, b], r2, NOW).changed).toBe(2);
    expect(get(db, b)?.roomId).toBe(r2);
    bulkMode(db, [a, b], 'joint', null, TODAY, NOW);
    expect(get(db, a)?.mode).toBe('joint');
  });

  it('eliminar varias se puede deshacer, con sus encadenadas', () => {
    const { db, a, b, c } = setup();
    const undo = bulkDelete(db, [a, b], NOW);
    expect(get(db, a)).toBeUndefined();
    expect(get(db, c)?.afterTaskId).toBeNull();
    undo();
    expect(get(db, a)).toBeDefined();
    expect(get(db, b)).toBeDefined();
    expect(get(db, c)?.afterTaskId).toBe(a);
  });
});
