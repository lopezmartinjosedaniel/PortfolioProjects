import { roomsQuery } from '../queries';
import {
  addExpense,
  balancesFor,
  deleteExpense,
  expenseShares,
  monthExpenses,
  monthPurchases,
  purchasesWithoutCost,
  setExpenseShares,
  settleMonth,
  updateExpense,
} from '../expenses';
import {
  completeTask,
  createHousehold,
  createTask,
  getMe,
  setPurchaseCost,
  undoCompletion,
} from '../repo';
import { members } from '../schema';
import { createTestDb } from '@/test/testDb';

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
  const me = getMe(db)!;
  db.insert(members)
    .values({
      id: 'luis',
      householdId,
      name: 'Luis',
      color: '#123456',
      isMe: false,
      createdAt: '2026-12-08T00:00:00.000Z',
      updatedAt: '2026-12-08T00:00:00.000Z',
    })
    .run();
  const roomId = roomsQuery(db).all()[0].id;
  const base = { householdId, roomId, intensity: 1 as const, today: TODAY, now: NOW };
  const shop = createTask(db, { ...base, title: 'Hacer la compra', frequencyDays: 7 });
  const sweep = createTask(db, { ...base, title: 'Barrer', frequencyDays: 2 });
  return { db, me, shop, sweep };
}

describe('gastos de la compra', () => {
  it('guarda el coste y quién pagó, y calcula el saldo del mes', () => {
    const { db, me, shop } = setup();
    completeTask(db, {
      taskId: shop,
      memberId: me.id,
      today: TODAY,
      now: NOW,
      cost: { cents: 6000, paidBy: me.id },
    });
    const later = new Date('2026-12-10T10:00:00Z');
    completeTask(db, {
      taskId: shop,
      memberId: 'luis',
      today: '2026-12-10',
      now: later,
      cost: { cents: 2000, paidBy: 'luis' },
    });
    const list = monthPurchases(db, '2026-12');
    expect(list.map((p) => p.costCents)).toEqual([2000, 6000]);
    expect(balancesFor(db, '2026-12')).toEqual([
      { memberId: me.id, paid: 6000, share: 4000, balance: 2000 },
      { memberId: 'luis', paid: 2000, share: 4000, balance: -2000 },
    ]);
    expect(monthPurchases(db, '2026-11')).toEqual([]);
  });

  it('deshacer quita el gasto; una compra sin coste se puede completar después', () => {
    const { db, me, shop, sweep } = setup();
    const id = completeTask(db, { taskId: shop, memberId: me.id, today: TODAY, now: NOW });
    completeTask(db, { taskId: sweep, memberId: me.id, today: TODAY, now: NOW });
    expect(purchasesWithoutCost(db, TODAY).map((p) => p.completionId)).toEqual([id]);
    // Pasada una semana ya no se reclama.
    expect(purchasesWithoutCost(db, '2026-12-14')).toEqual([]);
    setPurchaseCost(db, id, { cents: 1550, paidBy: 'luis' }, NOW);
    expect(purchasesWithoutCost(db, TODAY)).toEqual([]);
    expect(monthPurchases(db, '2026-12')).toMatchObject([{ costCents: 1550, paidBy: 'luis' }]);
    undoCompletion(db, id, NOW);
    expect(monthPurchases(db, '2026-12')).toEqual([]);
  });

  it('rechaza importes imposibles', () => {
    const { db, me, shop } = setup();
    expect(() =>
      completeTask(db, {
        taskId: shop,
        memberId: me.id,
        today: TODAY,
        now: NOW,
        cost: { cents: 0, paidBy: me.id },
      }),
    ).toThrow();
  });

  it('gastos a mano, reparto en porcentajes y saldar el mes', () => {
    const { db, me, shop } = setup();
    completeTask(db, {
      taskId: shop,
      memberId: me.id,
      today: TODAY,
      now: NOW,
      cost: { cents: 4000, paidBy: me.id },
    });
    const light = addExpense(
      db,
      { spentOn: '2026-12-09', concept: ' Luz ', cents: 6000, paidBy: 'luis' },
      NOW,
    );
    expect(monthExpenses(db, '2026-12')).toMatchObject([{ concept: 'Luz', costCents: 6000 }]);
    // A partes iguales: 100 € → 50 cada uno.
    expect(balancesFor(db, '2026-12').map((b) => b.balance)).toEqual([-1000, 1000]);
    // Ana paga el 40 % y Luis el 60 %.
    setExpenseShares(db, { [me.id]: 40, luis: 60 }, NOW);
    expect(expenseShares(db)).toEqual({ [me.id]: 40, luis: 60 });
    expect(balancesFor(db, '2026-12').map((b) => b.balance)).toEqual([0, 0]);
    expect(() => setExpenseShares(db, { [me.id]: 40, luis: 50 }, NOW)).toThrow();
    setExpenseShares(db, null, NOW);
    // Saldar apunta el pago y deja todo a 0; el pago no suma al total.
    expect(settleMonth(db, '2026-12', TODAY, NOW)).toBe(1);
    expect(balancesFor(db, '2026-12').map((b) => b.balance)).toEqual([0, 0]);
    expect(balancesFor(db, '2026-12').map((b) => b.share)).toEqual([5000, 5000]);
    expect(monthExpenses(db, '2026-12').find((e) => e.toMemberId)).toMatchObject({
      paidBy: me.id,
      toMemberId: 'luis',
      costCents: 1000,
      spentOn: TODAY,
    });
    // Un mes pasado se salda con fecha de su último día.
    addExpense(db, { spentOn: '2026-11-03', concept: 'Gas', cents: 3000, paidBy: me.id }, NOW);
    settleMonth(db, '2026-11', TODAY, NOW);
    expect(monthExpenses(db, '2026-11')[0]).toMatchObject({ spentOn: '2026-11-30' });
    // Editar y borrar.
    updateExpense(
      db,
      light,
      { spentOn: '2026-12-09', concept: 'Luz', cents: 7000, paidBy: 'luis' },
      NOW,
    );
    deleteExpense(db, light, NOW);
    expect(monthExpenses(db, '2026-12').map((e) => e.concept)).toEqual(['Pago para saldar']);
    expect(() =>
      addExpense(db, { spentOn: TODAY, concept: '', cents: 100, paidBy: me.id }, NOW),
    ).toThrow();
    expect(() =>
      addExpense(
        db,
        { spentOn: TODAY, concept: 'Pago', cents: 100, paidBy: me.id, toMemberId: me.id },
        NOW,
      ),
    ).toThrow();
  });
});
