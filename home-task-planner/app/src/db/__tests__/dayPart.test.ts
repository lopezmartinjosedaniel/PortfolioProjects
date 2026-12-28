import { doneOnQuery, lastDoneQuery, roomsQuery, tasksQuery } from '../queries';
import { createHousehold, createTask, updateTask } from '../repo';
import { buildTaskViews } from '../views';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const NOW = new Date('2026-12-14T10:00:00Z');
const TODAY = '2026-12-14';

describe('momento del día (0.46)', () => {
  it('se guarda al crear, se cambia al editar y llega a Hoy', () => {
    const db = createTestDb();
    const householdId = createHousehold(db, {
      name: 'Casa',
      myName: 'Ana',
      roomTypes: ['cocina'],
      today: TODAY,
      now: NOW,
    });
    const roomId = roomsQuery(db).all()[0].id;
    const id = createTask(db, {
      householdId,
      roomId,
      title: 'Recoger la cena',
      frequencyDays: 1,
      intensity: 1,
      today: TODAY,
      now: NOW,
      dayPart: 'night',
    });
    const view = () =>
      buildTaskViews({
        tasks: tasksQuery(db).all(),
        rooms: roomsQuery(db).all(),
        lastDone: lastDoneQuery(db).all(),
        doneToday: doneOnQuery(db, TODAY).all(),
        today: TODAY,
      }).find((v) => v.id === id)!;
    expect(view().dayPart).toBe('night');
    updateTask(db, id, { dayPart: 'morning' }, NOW);
    expect(view().dayPart).toBe('morning');
    // Editar otra cosa no lo toca; null lo quita.
    updateTask(db, id, { title: 'Recoger la mesa' }, NOW);
    expect(view().dayPart).toBe('morning');
    updateTask(db, id, { dayPart: null }, NOW);
    expect(view().dayPart).toBeNull();
    expect(() => updateTask(db, id, { dayPart: 'madrugada' as unknown as 'night' }, NOW)).toThrow(
      RangeError,
    );
  });
});
