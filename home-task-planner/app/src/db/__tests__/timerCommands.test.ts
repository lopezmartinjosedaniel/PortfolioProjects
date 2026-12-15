import { createRoutine, getActiveTimer, startTimer } from '../habitsRepo';
import { completions } from '../schema';
import { doneOnQuery, tasksQuery } from '../queries';
import { completeTask, createHousehold, getMe } from '../repo';
import { applyTimerCommand } from '../timerCommands';
import { timerStamp } from '@/domain/timer';
import { ALL_DAYS } from '@/domain/time';
import { roomRunId } from '@/domain/urgentRun';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const T0 = new Date(2026, 11, 7, 20, 0);
const at = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);
const TODAY = '2026-12-07';

function setup() {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: TODAY,
    now: T0,
  });
  const me = getMe(db)!;
  const id = (title: string) =>
    tasksQuery(db)
      .all()
      .find((t) => t.title === title)!.id;
  const stamp = () => {
    const t = getActiveTimer(db);
    return t ? timerStamp(t) : undefined;
  };
  return { db, householdId, me, id, stamp };
}

describe('botones de la notificación del temporizador', () => {
  it('pausa, reanuda y marca hecha con los minutos medidos', () => {
    const { db, me, id, stamp } = setup();
    const platos = id('Fregar los platos');
    startTimer(db, { memberId: me.id, taskId: platos, now: T0 });

    expect(applyTimerCommand(db, 'pause', stamp(), at(10))).toEqual({
      applied: true,
      command: 'pause',
    });
    expect(applyTimerCommand(db, 'resume', stamp(), at(15))).toMatchObject({ applied: true });
    const done = applyTimerCommand(db, 'done', stamp(), at(22));
    expect(done).toMatchObject({ applied: true, command: 'done', minutes: 17, nextTaskId: null });

    expect(getActiveTimer(db)).toBeNull();
    const [c] = db.select().from(completions).all();
    expect(c).toMatchObject({ taskId: platos, minutes: 17, timed: true, doneOn: TODAY });
  });

  it('una pulsación repetida o atrasada no hace nada', () => {
    const { db, me, id, stamp } = setup();
    startTimer(db, { memberId: me.id, taskId: id('Fregar los platos'), now: T0 });
    const shown = stamp();
    applyTimerCommand(db, 'pause', shown, at(5));
    // La misma notificación (estado anterior) entregada otra vez:
    expect(applyTimerCommand(db, 'pause', shown, at(6))).toEqual({ applied: false });
    expect(applyTimerCommand(db, 'done', shown, at(7))).toEqual({ applied: false });
    expect(applyTimerCommand(db, 'stop', undefined, at(7))).toEqual({ applied: false });
    expect(getActiveTimer(db)?.pausedAt).toBe(at(5).getTime());
    expect(doneOnQuery(db, TODAY).all()).toHaveLength(0);
  });

  it('detener descarta el tiempo sin marcar la tarea', () => {
    const { db, me, id, stamp } = setup();
    startTimer(db, { memberId: me.id, taskId: id('Fregar los platos'), now: T0 });
    expect(applyTimerCommand(db, 'stop', stamp(), at(3))).toMatchObject({ applied: true });
    expect(getActiveTimer(db)).toBeNull();
    expect(doneOnQuery(db, TODAY).all()).toHaveLength(0);
    // Sin temporizador, cualquier botón se ignora.
    expect(applyTimerCommand(db, 'done', 'x', at(4))).toEqual({ applied: false });
  });

  it('en una rutina, «Hecha» pasa a la siguiente tarea pendiente', () => {
    const { db, householdId, me, id, stamp } = setup();
    const [platos, basura, encimera] = [
      id('Fregar los platos'),
      id('Sacar la basura'),
      id('Limpiar la encimera'),
    ];
    const routineId = createRoutine(
      db,
      householdId,
      {
        name: 'Noche',
        timeMinutes: 21 * 60,
        daysMask: ALL_DAYS,
        ownerMemberId: me.id,
        taskIds: [platos, basura, encimera],
      },
      T0,
    );
    // La basura ya se sacó hoy: se salta.
    completeTask(db, { taskId: basura, memberId: me.id, today: TODAY, now: T0 });
    startTimer(db, { memberId: me.id, taskId: platos, routineId, now: T0 });

    const first = applyTimerCommand(db, 'done', stamp(), at(12));
    expect(first).toMatchObject({ applied: true, nextTaskId: encimera });
    expect(getActiveTimer(db)).toMatchObject({
      taskId: encimera,
      routineId,
      startedAt: at(12).getTime(),
    });

    const last = applyTimerCommand(db, 'done', stamp(), at(20));
    expect(last).toMatchObject({ applied: true, nextTaskId: null, minutes: 8 });
    expect(getActiveTimer(db)).toBeNull();
  });

  it('en «Hacer lo urgente», «Hecha» pasa a la siguiente urgente de la habitación', () => {
    const { db, me, stamp } = setup();
    const roomId = tasksQuery(db).all()[0].roomId;
    const own = tasksQuery(db)
      .all()
      .filter((t) => t.roomId === roomId);
    expect(own.length).toBeGreaterThan(1);
    const runId = roomRunId(roomId);
    startTimer(db, { memberId: me.id, taskId: own[0].id, routineId: runId, now: T0 });

    const first = applyTimerCommand(db, 'done', stamp(), at(5));
    expect(first).toMatchObject({ applied: true });
    const next = (first as { nextTaskId?: string | null }).nextTaskId;
    expect(next).toBeTruthy();
    expect(next).not.toBe(own[0].id);
    expect(own.map((t) => t.id)).toContain(next);
    expect(getActiveTimer(db)).toMatchObject({ taskId: next, routineId: runId });

    // Al acabar todas, el temporizador se cierra.
    let result = first;
    for (let i = 0; i < own.length && getActiveTimer(db); i++) {
      result = applyTimerCommand(db, 'done', stamp(), at(10 + i));
    }
    expect(result).toMatchObject({ applied: true, nextTaskId: null });
    expect(getActiveTimer(db)).toBeNull();
  });
});
