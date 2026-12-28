import { eq, sql } from 'drizzle-orm';

import { exportSnapshot, importSnapshot, parseSnapshot, snapshotWasSynced } from '../backup';
import { doneOnQuery, lastDoneQuery, roomsQuery, tasksQuery } from '../queries';
import {
  addAbsence,
  deleteAbsence,
  getProfile,
  getStrictness,
  loadAbsences,
  saveProfile,
  setStrictness,
  EMPTY_PROFILE,
} from '../personalRepo';
import { completeTask, createHousehold, getMe } from '../repo';
import { completionMembers, members, tasks } from '../schema';
import { assignPending, setTaskMode } from '../sharing';
import { buildTaskViews } from '../views';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const TODAY = '2026-12-09';
const NOW = new Date('2026-12-09T10:00:00Z');

function setup() {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: TODAY,
    now: new Date('2026-11-01T10:00:00Z'),
  });
  db.insert(members)
    .values({
      id: 'luis',
      householdId,
      name: 'Luis',
      color: '#3B5BA9',
      isMe: false,
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: NOW.toISOString(),
    })
    .run();
  const task = (title: string) =>
    db
      .select()
      .from(tasks)
      .all()
      .find((t) => t.title === title)!;
  return { db, ana: getMe(db)!, task };
}

describe('ausencias', () => {
  it('quien está ausente no recibe tareas, y sus fijas vuelven a la vuelta', () => {
    const { db, ana, task } = setup();
    setTaskMode(db, task('Sacar la basura').id, 'fixed', 'luis', TODAY, NOW);
    const id = addAbsence(db, {
      memberId: 'luis',
      startDate: TODAY,
      endDate: '2026-12-12',
      today: TODAY,
      now: NOW,
    });
    const all = db.select().from(tasks).all();
    expect(all.every((t) => t.mode === 'joint' || t.assignedMemberId === ana.id)).toBe(true);
    deleteAbsence(db, id, TODAY, NOW);
    expect(task('Sacar la basura').assignedMemberId).toBe('luis');
  });

  it('una conjunta solo cuenta para quien está', () => {
    const { db, ana, task } = setup();
    addAbsence(db, { memberId: 'luis', startDate: TODAY, endDate: TODAY, today: TODAY, now: NOW });
    const c = completeTask(db, {
      taskId: task('Fregar el suelo').id,
      memberId: ana.id,
      today: TODAY,
      now: NOW,
      together: true,
    });
    const who = db
      .select()
      .from(completionMembers)
      .where(eq(completionMembers.completionId, c))
      .all();
    expect(who.map((w) => w.memberId)).toEqual([ana.id]);
  });

  it('en vacaciones no vence nada y no se reasigna', () => {
    const { db } = setup();
    addAbsence(db, {
      memberId: null,
      startDate: '2026-11-01',
      endDate: '2026-12-20',
      today: TODAY,
      now: NOW,
    });
    expect(assignPending(db, TODAY, NOW)).toBe(0);
    const views = buildTaskViews({
      tasks: tasksQuery(db).all(),
      rooms: roomsQuery(db).all(),
      lastDone: lastDoneQuery(db).all(),
      doneToday: doneOnQuery(db, TODAY).all(),
      today: TODAY,
      absences: loadAbsences(db),
    });
    expect(views.every((v) => v.due >= '2026-12-21')).toBe(true);
  });

  it('las ausencias, el perfil y los ajustes van a la cola de sincronización', () => {
    const { db, ana } = setup();
    db.run(sql`DELETE FROM outbox`);
    addAbsence(db, { memberId: null, startDate: TODAY, endDate: TODAY, today: TODAY, now: NOW });
    saveProfile(
      db,
      ana.id,
      { ...EMPTY_PROFILE, wakeMinutes: 420, preferences: { Planchar: 'avoid' } },
      NOW,
    );
    setStrictness(db, 'demanding', NOW);
    const queued = db.all(sql`SELECT DISTINCT table_name FROM outbox`) as { table_name: string }[];
    expect(queued.map((q) => q.table_name).sort()).toEqual(
      expect.arrayContaining(['absences', 'household_settings', 'profiles']),
    );
    expect(getProfile(db, ana.id)).toMatchObject({
      wakeMinutes: 420,
      preferences: { Planchar: 'avoid' },
    });
    expect(getStrictness(db)).toBe('demanding');
  });
});

describe('preferencias en el reparto', () => {
  it('con cargas parecidas, gana quien marcó «me gusta»', () => {
    const { db, task } = setup();
    saveProfile(
      db,
      'luis',
      { ...EMPTY_PROFILE, preferences: { 'Fregar los platos': 'like' } },
      NOW,
    );
    db.update(tasks)
      .set({ assignedMemberId: null })
      .where(eq(tasks.id, task('Fregar los platos').id))
      .run();
    assignPending(db, TODAY, NOW);
    expect(task('Fregar los platos').assignedMemberId).toBe('luis');
  });
});

describe('copia de seguridad', () => {
  it('exportar e importar deja el móvil igual, conmigo como yo', () => {
    const { db, ana, task } = setup();
    completeTask(db, {
      taskId: task('Fregar los platos').id,
      memberId: ana.id,
      today: TODAY,
      now: NOW,
    });
    addAbsence(db, {
      memberId: null,
      startDate: '2026-12-24',
      endDate: '2026-12-26',
      today: TODAY,
      now: NOW,
    });
    const json = JSON.stringify(exportSnapshot(db, NOW));
    expect(json).not.toContain('is_me');

    const other = createTestDb();
    importSnapshot(other, parseSnapshot(json));
    expect(getMe(other)?.id).toBe(ana.id);
    expect(other.select().from(tasks).all()).toHaveLength(db.select().from(tasks).all().length);
    expect(loadAbsences(other)).toHaveLength(1);
    expect(lastDoneQuery(other).all()).toEqual(lastDoneQuery(db).all());
    // Queda en la cola para subirlo.
    expect(
      (other.all(sql`SELECT COUNT(*) AS n FROM outbox`) as { n: number }[])[0].n,
    ).toBeGreaterThan(0);
  });

  it('sabe si el hogar de la copia estaba en el servidor', () => {
    const { db, ana } = setup();
    expect(snapshotWasSynced(exportSnapshot(db, NOW))).toBe(false);
    db.update(members).set({ userId: 'u1' }).where(eq(members.id, ana.id)).run();
    expect(snapshotWasSynced(exportSnapshot(db, NOW))).toBe(true);
  });

  it('rechaza un archivo que no es una copia', () => {
    expect(() => parseSnapshot('{"app":"otra"}')).toThrow('formato');
  });
});
