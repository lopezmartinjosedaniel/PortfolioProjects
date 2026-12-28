import { forecastTasks } from '@/domain/forecast';
import { createTestDb } from '@/test/testDb';
import { toForecastTask } from '@/ui/calendar/model';

import { doneOnQuery, lastDoneQuery, roomsQuery, tasksQuery } from '../queries';
import {
  completeTask,
  createHousehold,
  createTask,
  getMe,
  postponeTask,
  undoCompletion,
  updateTask,
} from '../repo';
import { buildRoomViews, buildTaskViews } from '../views';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const NOW = new Date('2026-12-07T10:00:00Z');
const TODAY = '2026-12-07';

function setup() {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: TODAY,
    now: NOW,
  });
  const roomId = roomsQuery(db).all()[0].id;
  const me = getMe(db)!;
  const add = (date: string | null) =>
    createTask(db, {
      householdId,
      roomId,
      title: 'Llamar al fontanero',
      frequencyDays: 7,
      intensity: 1,
      today: TODAY,
      now: NOW,
      oneOff: true,
      date,
    });
  return { db, me, add, roomId, householdId };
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
const find = (db: ReturnType<typeof createTestDb>, id: string, today = TODAY) =>
  views(db, today).find((v) => v.id === id);

describe('tareas puntuales', () => {
  it('sin fecha tocan hoy y cada día, sin quedar vencidas', () => {
    const { db, add } = setup();
    const id = add(null);
    expect(find(db, id)).toMatchObject({ oneOff: true, due: TODAY, status: 'today' });
    expect(find(db, id, '2026-12-10')).toMatchObject({ due: '2026-12-10', status: 'today' });
  });

  it('con fecha aparecen ese día y luego quedan vencidas', () => {
    const { db, add } = setup();
    const id = add('2026-12-09');
    expect(find(db, id)).toMatchObject({ due: '2026-12-09', status: 'upcoming' });
    expect(find(db, id, '2026-12-11')).toMatchObject({ status: 'overdue', overdueDays: 2 });
  });

  it('no se puede poner una fecha pasada', () => {
    const { add } = setup();
    expect(() => add('2026-12-01')).toThrow('anterior a hoy');
  });

  it('al hacerla sigue en «Hechas» ese día y luego desaparece; deshacer la devuelve', () => {
    const { db, add, me } = setup();
    const id = add(null);
    const done = completeTask(db, { taskId: id, memberId: me.id, today: TODAY, now: NOW });
    expect(find(db, id)?.doneTodayId).toBe(done);
    expect(find(db, id, '2026-12-08')).toBeUndefined();
    undoCompletion(db, done, NOW);
    expect(find(db, id, '2026-12-08')).toMatchObject({ status: 'today' });
  });

  it('aplazar una sin fecha la deja para ese día', () => {
    const { db, add } = setup();
    const id = add(null);
    postponeTask(db, id, '2026-12-09', NOW);
    expect(find(db, id)).toMatchObject({ due: '2026-12-09', status: 'upcoming' });
  });

  it('el calendario la prevé una sola vez', () => {
    const { db, add } = setup();
    const id = add('2026-12-09');
    const occ = forecastTasks(views(db).map(toForecastTask), TODAY, '2026-12-31', TODAY).filter(
      (o) => o.taskId === id,
    );
    expect(occ.map((o) => o.date)).toEqual(['2026-12-09']);
  });

  it('cuenta para el progreso de hoy de la habitación, como en Hoy (0.39.1)', () => {
    const { db, add } = setup();
    const before = buildRoomViews(roomsQuery(db).all(), views(db))[0];
    add(TODAY);
    const after = buildRoomViews(roomsQuery(db).all(), views(db))[0];
    expect(after.due).toBe(before.due + 1);
    expect(after.pending).toBe(before.pending + 1);
  });

  it('se puede pasar de periódica a puntual y cambiar su fecha', () => {
    const { db, roomId, householdId } = setup();
    const id = createTask(db, {
      householdId,
      roomId,
      title: 'Pintar',
      frequencyDays: 30,
      intensity: 3,
      today: TODAY,
      now: NOW,
    });
    updateTask(db, id, { oneOff: true, date: '2026-12-20' }, NOW);
    expect(find(db, id)).toMatchObject({ oneOff: true, due: '2026-12-20', frequencyDays: 1 });
    updateTask(db, id, { date: null }, NOW);
    expect(find(db, id)).toMatchObject({ due: TODAY });
  });
});
