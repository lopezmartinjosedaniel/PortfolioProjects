import { eq } from 'drizzle-orm';

import {
  addAppliance,
  applianceTasks,
  deleteAppliance,
  listAppliances,
  updateAppliance,
} from '../appliances';
import { createHousehold } from '../repo';
import { rooms, tasks } from '../schema';
import { hasSaneDates } from '@/sync/sanity';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));
jest.mock('@/db/client', () => ({ db: {} }));

const TODAY = '2027-02-24';
const NOW = new Date('2027-02-24T10:00:00Z');

function setup() {
  const db = createTestDb();
  createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: TODAY,
    now: new Date('2027-02-01T10:00:00Z'),
  });
  return { db, room: db.select().from(rooms).get()! };
}

describe('aparatos en la base de datos (0.98, MA)', () => {
  it('añadir crea sus tareas normales, de mantenimiento y con su duración', () => {
    const { db, room } = setup();
    const id = addAppliance(db, {
      kind: 'lavavajillas',
      roomId: room.id,
      brand: '  Marca ',
      warrantyUntil: '2029-02-24',
      today: TODAY,
      now: NOW,
    });
    const [a] = listAppliances(db);
    expect(a).toMatchObject({
      id,
      name: 'Lavavajillas',
      brand: 'Marca',
      warrantyUntil: '2029-02-24',
    });
    const own = applianceTasks(db, id);
    expect(own.map((t) => t.title)).toEqual([
      'Limpiar el filtro del lavavajillas',
      'Lavavajillas en vacío con limpiador',
    ]);
    expect(own.every((t) => t.category === 'mantenimiento' && t.roomId === room.id)).toBe(true);
    expect(own[0].estMinutes).toBe(10);
  });

  it('cambia la ficha y no acepta fechas raras ni nombres vacíos', () => {
    const { db, room } = setup();
    const id = addAppliance(db, {
      kind: 'otro',
      name: 'Robot',
      roomId: room.id,
      today: TODAY,
      now: NOW,
    });
    expect(applianceTasks(db, id)).toEqual([]);
    updateAppliance(db, id, { model: 'R2', note: 'Manual en el cajón' }, NOW);
    expect(listAppliances(db)[0]).toMatchObject({ model: 'R2', note: 'Manual en el cajón' });
    expect(() => updateAppliance(db, id, { warrantyUntil: 'pronto' }, NOW)).toThrow(RangeError);
    expect(() => updateAppliance(db, id, { name: '  ' }, NOW)).toThrow();
  });

  it('al quitarlo, sus tareas se van con él o se quedan sueltas', () => {
    const { db, room } = setup();
    const a = addAppliance(db, { kind: 'humo', roomId: room.id, today: TODAY, now: NOW });
    const b = addAppliance(db, { kind: 'campana', roomId: room.id, today: TODAY, now: NOW });
    const aTasks = applianceTasks(db, a);
    const [bTask] = applianceTasks(db, b);
    expect(deleteAppliance(db, a, NOW, true)).toBe(2);
    expect(
      aTasks.every((t) => db.select().from(tasks).where(eq(tasks.id, t.id)).get()!.deletedAt),
    ).toBe(true);
    deleteAppliance(db, b, NOW, false);
    const loose = db.select().from(tasks).where(eq(tasks.id, bTask.id)).get()!;
    expect(loose.deletedAt).toBeNull();
    expect(loose.applianceId).toBeNull();
    expect(listAppliances(db)).toEqual([]);
  });

  it('las fechas que llegan de fuera se comprueban', () => {
    expect(hasSaneDates('appliances', { bought_on: '2027-01-01', warranty_until: null })).toBe(
      true,
    );
    expect(hasSaneDates('appliances', { warranty_until: 'zzzz' })).toBe(false);
  });
});
