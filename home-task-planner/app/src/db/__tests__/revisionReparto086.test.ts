import { eq, isNull } from 'drizzle-orm';

import { awayDuring } from '@/domain/profile';
import { rebalanceWeek, type RebalanceTask } from '@/domain/rebalance';
import { pickAssignee } from '@/domain/rotation';
import { createTestDb } from '@/test/testDb';

import { assignWhy } from '../assignWhy';
import { autoRebalance, mayAutoRebalance, weekRebalance } from '../rebalance';
import { completeTask, createHousehold, getMe } from '../repo';
import { absences, householdSettings, members, routines, routineTasks, tasks } from '../schema';
import { assignPending, setAssignee } from '../sharing';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const START = '2026-11-02';
const at = (day: string, h = '09:00') => new Date(`${day}T${h}:00Z`);

function setup() {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina', 'bano', 'salon'],
    today: START,
    now: at(START),
  });
  autoRebalance(db, START, at(START, '09:30'));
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
  const row = (id: string) => db.select().from(tasks).where(eq(tasks.id, id)).get()!;
  return { db, householdId, ana, all, row };
}

describe('revisión del reparto (0.86)', () => {
  it('RV1: al hacerla, va a quien estará en casa el día que vuelve a tocar', () => {
    const { db, householdId, ana, all, row } = setup();
    const day2 = '2026-11-03';
    db.insert(absences)
      .values({
        id: 'vac',
        householdId,
        memberId: ana,
        startDate: day2,
        endDate: '2026-11-10',
        createdAt: at(START).toISOString(),
        updatedAt: at(START).toISOString(),
      })
      .run();
    const daily = all().find((t) => t.frequencyDays === 1 && t.mode === 'rotating')!;
    // Luis lleva mucha más carga: sin mirar el día que toca, se la daría a Ana.
    for (const other of all()
      .filter((x) => x.id !== daily.id)
      .slice(0, 6)) {
      completeTask(db, {
        taskId: other.id,
        memberId: 'luis',
        today: START,
        now: at(START, '19:00'),
        minutes: 60,
      });
    }
    completeTask(db, { taskId: daily.id, memberId: 'luis', today: START, now: at(START, '20:00') });
    // Mañana Ana está de vacaciones: le toca a Luis aunque hoy Ana esté.
    expect(row(daily.id).assignedMemberId).toBe('luis');
  });

  it('RV1: quien está fuera hoy pero vuelve antes del día que toca la conserva', () => {
    const { db, householdId, all, row } = setup();
    const t = all().find((x) => x.frequencyDays >= 7 && x.mode === 'rotating')!;
    setAssignee(db, t.id, 'luis', at(START));
    db.update(tasks).set({ byHand: false }).where(eq(tasks.id, t.id)).run();
    completeTask(db, { taskId: t.id, memberId: 'luis', today: START, now: at(START, '11:00') });
    db.update(tasks).set({ assignedMemberId: 'luis' }).where(eq(tasks.id, t.id)).run();
    db.insert(absences)
      .values({
        id: 'hoy',
        householdId,
        memberId: 'luis',
        startDate: '2026-11-03',
        endDate: '2026-11-03',
        createdAt: at(START).toISOString(),
        updatedAt: at(START).toISOString(),
      })
      .run();
    assignPending(db, '2026-11-03', at('2026-11-03'));
    expect(row(t.id).assignedMemberId).toBe('luis');
  });

  it('RV2: lo que está en la rutina de una persona es suyo y el ajuste no lo mueve', () => {
    const { db, householdId, ana, all, row } = setup();
    const t = all().find((x) => x.mode === 'rotating' && x.assignedMemberId === ana)!;
    const iso = at(START).toISOString();
    db.insert(routines)
      .values({
        id: 'r1',
        householdId,
        name: 'Mañana de Luis',
        daysMask: 127,
        ownerMemberId: 'luis',
        createdAt: iso,
        updatedAt: iso,
      })
      .run();
    db.insert(routineTasks)
      .values({
        id: 'rt1',
        householdId,
        routineId: 'r1',
        taskId: t.id,
        position: 0,
        createdAt: iso,
        updatedAt: iso,
      })
      .run();
    assignPending(db, START, at(START, '11:00'));
    expect(row(t.id).assignedMemberId).toBe('luis');
    expect(assignWhy(db, t.id, START)).toBe('routine');
    const plan = weekRebalance(db, START);
    expect(plan.changes.some((c) => c.taskId === t.id)).toBe(false);
  });

  it('RV3: fuera a la hora de la tarea, no todo el día', () => {
    const r = { awayMask: 0b0011111, awayFrom: 9 * 60, awayTo: 18 * 60, teleworkMask: 0 };
    const monday = '2026-11-02';
    expect(awayDuring(r, monday, 'morning')).toBe(true);
    expect(awayDuring(r, monday, 'afternoon')).toBe(true);
    expect(awayDuring(r, monday, 'night')).toBe(false);
    // Hasta las 17: solo media tarde fuera, así que por la tarde cuenta como en casa.
    expect(awayDuring({ ...r, awayTo: 17 * 60 }, monday, 'afternoon')).toBe(false);
    expect(awayDuring(r, monday, null)).toBe(true);
    expect(awayDuring(r, '2026-11-07', 'morning')).toBe(false);
    expect(awayDuring({ ...r, awayFrom: 8 * 60, awayTo: 15 * 60 }, monday, 'afternoon')).toBe(
      false,
    );
    expect(awayDuring({ ...r, teleworkMask: 1 }, monday, 'morning')).toBe(false);
  });

  it('RV4: el ajuste parte de la carga de 14 días, no de lo hecho desde el lunes', () => {
    const t: RebalanceTask = {
      id: 'a',
      title: 'a',
      due: '2026-11-04',
      estMinutes: 20,
      intensity: 1,
      memberId: 'm',
      movable: true,
    };
    const base = {
      tasks: [t],
      memberIds: ['d', 'm'],
      absences: [],
      today: '2026-11-02',
      done: new Map([['d', { minutes: 0, load: 0 }]]),
      lastDoneBy: new Map(),
      preferences: new Map(),
    };
    // Sin carga de 14 días, Dani (nada hecho esta semana) se la llevaría.
    expect(
      rebalanceWeek({ ...base, done: new Map([['m', { minutes: 200, load: 200 }]]) }).changes,
    ).toHaveLength(1);
    // Con ella, Dani lleva mucho de la semana pasada: se queda con María.
    const r = rebalanceWeek({
      ...base,
      baseLoads: new Map([
        ['d', 300],
        ['m', 100],
      ]),
    });
    expect(r.changes).toHaveLength(0);
  });

  it('RV5: entre empatados, evita a quien ese día pasaría del doble de su media', () => {
    const loads = new Map([
      ['d', 100],
      ['m', 100],
    ]);
    const roomCounts = new Map([['m', 5]]);
    expect(pickAssignee(['d', 'm'], loads, new Map(), new Map(), { roomCounts })).toBe('m');
    expect(
      pickAssignee(['d', 'm'], loads, new Map(), new Map(), {
        roomCounts,
        busyDay: new Set(['m']),
      }),
    ).toBe('d');
  });

  it('RV6: el ajuste apunta el día del cambio; al hacerla se borra', () => {
    const { db, all, row } = setup();
    const changes = autoRebalance(db, START, at(START, '10:01'))!;
    expect(changes.length).toBeGreaterThan(0);
    const moved = row(changes[0].taskId);
    expect(moved.autoOn).toBe(START);
    completeTask(db, {
      taskId: moved.id,
      memberId: moved.assignedMemberId!,
      today: START,
      now: at(START, '20:00'),
    });
    expect(row(moved.id).autoOn).toBeNull();
    expect(all().filter((t) => t.autoOn === START).length).toBe(changes.length - 1);
  });

  it('RV7: un solo móvil ajusta al día', () => {
    const { db, householdId, ana } = setup();
    // Este móvil pasa a ser el de Luis (ni creó el hogar ni es admin).
    db.update(members).set({ isMe: false }).where(eq(members.id, ana)).run();
    db.update(members).set({ isMe: true }).where(eq(members.id, 'luis')).run();
    const today = '2026-11-05';
    expect(mayAutoRebalance(db, '2026-11-04', today)).toBe(false);
    expect(mayAutoRebalance(db, '2026-11-03', today)).toBe(false);
    expect(mayAutoRebalance(db, '2026-11-02', today)).toBe(true);
    expect(mayAutoRebalance(db, null, today)).toBe(true);
    // Una fecha del futuro (mal puesta por otro móvil) no bloquea el ajuste.
    expect(mayAutoRebalance(db, '2099-01-01', today)).toBe(true);
    db.update(householdSettings)
      .set({ autoRebalancedOn: '2026-11-04' })
      .where(eq(householdSettings.id, householdId))
      .run();
    expect(autoRebalance(db, today, at(today))).toBeNull();
    // Quien creó el hogar ajusta siempre, y lo apunta para los demás.
    db.update(members).set({ isMe: true }).where(eq(members.id, ana)).run();
    db.update(members).set({ isMe: false }).where(eq(members.id, 'luis')).run();
    expect(autoRebalance(db, today, at(today))).not.toBeNull();
    expect(db.select().from(householdSettings).get()!.autoRebalancedOn).toBe(today);
  });
});
