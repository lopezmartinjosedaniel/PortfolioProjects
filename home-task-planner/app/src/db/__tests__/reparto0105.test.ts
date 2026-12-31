import { buildAssignWorld } from '../assignWorld';
import { addOfflineMember } from '../offline';
import { roomsQuery, tasksQuery } from '../queries';
import { completeTask, createHousehold, createTask, getMe } from '../repo';
import {
  addOwnOrder,
  currentOrderPairs,
  orderPairsOf,
  removeOwnOrder,
  setRuleOrder,
  taskOrderSettings,
} from '../taskOrder';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

/** RF2 (0.105): quien hizo la anterior de la cadena gana el empate de la siguiente. */
const NOW = new Date('2026-12-07T10:00:00Z');
const TODAY = '2026-12-07';

it('en el desempate, tender cuenta para quien puso la lavadora', () => {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: TODAY,
    now: NOW,
  });
  const me = getMe(db)!;
  const sam = addOfflineMember(db, 'Sam', NOW);
  const roomId = roomsQuery(db).all()[0].id;
  const base = { householdId, roomId, intensity: 1 as const, today: TODAY, now: NOW };
  const wash = createTask(db, { ...base, title: 'Lavadora', frequencyDays: 7 });
  const hang = createTask(db, {
    ...base,
    title: 'Tender',
    frequencyDays: 7,
    after: { taskId: wash, days: 1 },
  });
  completeTask(db, { taskId: wash, memberId: sam, today: TODAY, now: NOW });
  const row = tasksQuery(db)
    .all()
    .find((t) => t.id === hang)!;
  const chain = buildAssignWorld(db, TODAY).context(row).chain!;
  expect(chain.get(sam)).toBeGreaterThan(0);
  expect(chain.get(me.id) ?? 0).toBe(0);
});

describe('orden lógico (0.105, DL2–DL4)', () => {
  function setup() {
    const db = createTestDb();
    const householdId = createHousehold(db, {
      name: 'Casa',
      myName: 'Ana',
      roomTypes: ['salon'],
      today: TODAY,
      now: NOW,
    });
    const roomId = roomsQuery(db).all()[0].id;
    const base = { householdId, roomId, intensity: 1 as const, today: TODAY, now: NOW };
    const vac = createTask(db, { ...base, title: 'Aspirar el salón', frequencyDays: 7 });
    const mop = createTask(db, { ...base, title: 'Fregar el suelo', frequencyDays: 7 });
    const water = createTask(db, { ...base, title: 'Regar las plantas', frequencyDays: 7 });
    const mine = new Set([vac, mop, water]);
    return { db, vac, mop, water, mine };
  }
  // El hogar trae también las tareas de las plantillas del salón: solo miramos las nuestras.
  let mine = new Set<string>();
  const keys = (pairs: { before: string; after: string }[]) =>
    pairs
      .filter((p) => mine.has(p.before) && mine.has(p.after))
      .map((p) => `${p.before}>${p.after}`)
      .sort();

  it('aspirar va antes de fregar sin hacer nada, y se puede quitar y volver a poner', () => {
    const s = setup();
    const { db, vac, mop } = s;
    mine = s.mine;
    expect(keys(currentOrderPairs(db))).toEqual([`${vac}>${mop}`]);
    setRuleOrder(db, vac, mop, false, NOW);
    expect(keys(currentOrderPairs(db))).toEqual([]);
    expect(orderPairsOf(db, mop).find((p) => p.before === vac)).toMatchObject({ off: true });
    setRuleOrder(db, vac, mop, true, NOW);
    expect(keys(currentOrderPairs(db))).toEqual([`${vac}>${mop}`]);
  });

  it('los órdenes propios se añaden y se quitan; el contrario se sustituye', () => {
    const s = setup();
    const { db, vac, mop, water } = s;
    mine = s.mine;
    addOwnOrder(db, water, vac, NOW);
    expect(keys(currentOrderPairs(db))).toEqual([`${vac}>${mop}`, `${water}>${vac}`].sort());
    addOwnOrder(db, vac, water, NOW);
    expect(taskOrderSettings(db).own).toEqual([{ before: vac, after: water }]);
    removeOwnOrder(db, vac, water, NOW);
    expect(taskOrderSettings(db).own).toEqual([]);
    expect(() => addOwnOrder(db, vac, vac, NOW)).toThrow();
  });

  it('en el desempate, fregar cuenta para quien aspira ese mismo día (DL3)', () => {
    const { db, vac, mop } = setup();
    const sam = addOfflineMember(db, 'Sam', NOW);
    const world = buildAssignWorld(db, TODAY);
    world.assign(vac, sam);
    const row = tasksQuery(db)
      .all()
      .find((t) => t.id === mop)!;
    expect(world.context(row).chain!.get(sam)).toBe(1);
  });
});
