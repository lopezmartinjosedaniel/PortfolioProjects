import { eq } from 'drizzle-orm';

import { achievementsData } from '../achievementsData';
import {
  cancelDeepClean,
  deepCandidates,
  deepProgress,
  deepState,
  settleDeep,
  startDeepClean,
} from '../deepClean';
import { completeTask, createHousehold, getMe } from '../repo';
import { tasks } from '../schema';
import { planDeep } from '@/domain/deepClean';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));
jest.mock('@/db/client', () => ({ db: {} }));

const TODAY = '2027-03-01';
const NOW = new Date('2027-03-01T10:00:00Z');

function setup() {
  const db = createTestDb();
  createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina', 'bano'],
    today: TODAY,
    now: new Date('2027-02-01T10:00:00Z'),
  });
  return { db, me: getMe(db)! };
}

describe('limpieza a fondo en la base de datos (0.97, LF)', () => {
  it('crea puntuales con fecha, sigue el avance y al acabar suma el logro', () => {
    const { db, me } = setup();
    const items = deepCandidates(db);
    expect(items.some((i) => i.title === 'Horno a fondo')).toBe(true);
    const plan = planDeep(items, 2, TODAY);
    const ids = startDeepClean(db, plan, 2, TODAY, NOW);
    expect(ids).toHaveLength(items.length);
    const row = db.select().from(tasks).where(eq(tasks.id, ids[0])).get()!;
    expect(row.oneOff).toBe(true);
    expect(row.category).toBe('limpieza');
    expect(deepProgress(db, TODAY)).toMatchObject({ total: items.length, done: 0, week: 1 });

    for (const id of ids) completeTask(db, { taskId: id, memberId: me.id, today: TODAY, now: NOW });
    expect(settleDeep(db, TODAY, NOW)).toBe(true);
    expect(deepState(db)).toEqual({ plan: null, done: 1 });
    const afondo = achievementsData(db, TODAY).list.find((p) => p.family.id === 'afondo')!;
    expect(afondo.reached).toBe(1);
  });

  it('lo que no se hizo en una semana pasada pasa a hoy', () => {
    const { db } = setup();
    const items = deepCandidates(db).slice(0, 1);
    const [id] = startDeepClean(db, planDeep(items, 2, TODAY), 2, TODAY, NOW);
    const later = '2027-03-09';
    expect(settleDeep(db, later, NOW)).toBe(false);
    const row = db.select().from(tasks).where(eq(tasks.id, id)).get()!;
    expect(row.postponedUntil).toBe(later);
  });

  it('dejar el plan quita lo que falta y no cuenta', () => {
    const { db, me } = setup();
    const items = deepCandidates(db).slice(0, 2);
    const ids = startDeepClean(db, planDeep(items, 2, TODAY), 2, TODAY, NOW);
    completeTask(db, { taskId: ids[0], memberId: me.id, today: TODAY, now: NOW });
    expect(cancelDeepClean(db, NOW)).toBe(1);
    expect(db.select().from(tasks).where(eq(tasks.id, ids[1])).get()!.deletedAt).not.toBeNull();
    expect(deepState(db)).toEqual({ plan: null, done: 0 });
  });
});
