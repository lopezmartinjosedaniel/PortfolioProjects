import { lastDoneQuery, doneOnQuery, roomsQuery, tasksQuery } from '../queries';
import { completeTask, createHousehold, createTask, getMe, updateTask } from '../repo';
import { buildTaskViews, todayLists } from '../views';
import { forecastTasks } from '@/domain/forecast';
import { toForecastTask } from '@/ui/calendar/model';
import { createTestDb } from '@/test/testDb';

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
  const trash = createTask(db, {
    ...base,
    title: 'Sacar la basura',
    frequencyDays: 1,
    recurrence: 'w:4,1',
  });
  return { db, me, base, trash };
}

function views(db: ReturnType<typeof createTestDb>, today = TODAY) {
  return buildTaskViews({
    tasks: tasksQuery(db).all(),
    rooms: roomsQuery(db).all(),
    lastDone: lastDoneQuery(db).all(),
    doneToday: doneOnQuery(db, today).all(),
    today,
  });
}
const viewOf = (db: ReturnType<typeof createTestDb>, id: string, today = TODAY) =>
  views(db, today).find((v) => v.id === id)!;

describe('tareas en días concretos', () => {
  it('toca los días del patrón, no cada N días', () => {
    const { db, me, trash } = setup();
    const row = tasksQuery(db)
      .all()
      .find((t) => t.id === trash)!;
    expect(row).toMatchObject({ recurrence: 'w:1,4', frequencyDays: 4 });
    // Lunes: no toca; la próxima, el martes.
    expect(viewOf(db, trash)).toMatchObject({ due: '2026-12-15', status: 'upcoming' });
    expect(todayLists(views(db)).today.map((t) => t.id)).not.toContain(trash);
    expect(viewOf(db, trash, '2026-12-15')).toMatchObject({ status: 'today', urgency: 1 });
    // Hecha el martes: el viernes.
    completeTask(db, { taskId: trash, memberId: me.id, today: '2026-12-15', now: NOW });
    expect(viewOf(db, trash, '2026-12-16').due).toBe('2026-12-18');
    // Si no se hace el viernes, el sábado está vencida.
    expect(viewOf(db, trash, '2026-12-19')).toMatchObject({ status: 'overdue', overdueDays: 1 });
  });

  it('el calendario la prevé solo esos días', () => {
    const { db, trash } = setup();
    const occ = forecastTasks(views(db).map(toForecastTask), TODAY, '2026-12-27', TODAY).filter(
      (o) => o.taskId === trash,
    );
    expect(occ.map((o) => o.date)).toEqual([
      '2026-12-15',
      '2026-12-18',
      '2026-12-22',
      '2026-12-25',
    ]);
  });

  it('se edita, se quita y no pierde su frecuencia al guardar sin cambios', () => {
    const { db, trash } = setup();
    updateTask(db, trash, { title: 'Basura', frequencyDays: 1 }, NOW);
    expect(viewOf(db, trash)).toMatchObject({ recurrence: 'w:1,4', frequencyDays: 4 });
    updateTask(db, trash, { recurrence: 'mw:1:5' }, NOW);
    expect(viewOf(db, trash)).toMatchObject({ due: '2027-01-02', frequencyDays: 30 });
    updateTask(db, trash, { recurrence: null, frequencyDays: 3 }, NOW);
    expect(viewOf(db, trash)).toMatchObject({ recurrence: null, frequencyDays: 3 });
    expect(() => updateTask(db, trash, { recurrence: 'w:' }, NOW)).toThrow();
  });

  it('una puntual o encadenada no lleva patrón', () => {
    const { db, base, trash } = setup();
    const once = createTask(db, {
      ...base,
      title: 'Llamar',
      frequencyDays: 1,
      oneOff: true,
      recurrence: 'w:1',
    });
    const after = createTask(db, {
      ...base,
      title: 'Bolsas',
      frequencyDays: 1,
      after: { taskId: trash, days: 0 },
      recurrence: 'w:2',
    });
    expect(viewOf(db, once).recurrence).toBeNull();
    expect(viewOf(db, after)).toMatchObject({ recurrence: null, frequencyDays: 4 });
    // Guardar la encadenada sin cambios conserva la frecuencia de la anterior.
    updateTask(db, after, { title: 'Bolsas nuevas', frequencyDays: 1 }, NOW);
    expect(viewOf(db, after).frequencyDays).toBe(4);
  });
});
