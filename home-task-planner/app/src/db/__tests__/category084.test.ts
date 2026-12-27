import { createHousehold, setTaskCategory } from '../repo';
import { roomsQuery, tasksQuery, lastDoneQuery, lastSkipQuery, doneOnQuery } from '../queries';
import { buildTaskViews } from '../views';
import { loadAbsences } from '../personalRepo';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const TODAY = '2026-12-09';
const views = (db: ReturnType<typeof createTestDb>) =>
  buildTaskViews({
    tasks: tasksQuery(db).all(),
    rooms: roomsQuery(db).all(),
    lastDone: lastDoneQuery(db).all(),
    skips: lastSkipQuery(db).all(),
    doneToday: doneOnQuery(db, TODAY).all(),
    today: TODAY,
    absences: loadAbsences(db),
  });

it('el tipo sale del título y se puede cambiar o volver a automático', () => {
  const db = createTestDb();
  createHousehold(db, {
    name: 'C',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: TODAY,
    now: new Date(),
  });
  const platos = views(db).find((v) => v.title === 'Fregar los platos')!;
  expect(platos.category).toBe('cocina');
  setTaskCategory(db, platos.id, 'limpieza', new Date());
  expect(views(db).find((v) => v.id === platos.id)!.category).toBe('limpieza');
  setTaskCategory(db, platos.id, null, new Date());
  expect(views(db).find((v) => v.id === platos.id)!.category).toBe('cocina');
});
