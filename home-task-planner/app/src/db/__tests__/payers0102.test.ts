// 0.102 · Varias personas pagan y cuentas conjuntas (lienzo 40, PG1–PG5 y CC1–CC10).
import { eq } from 'drizzle-orm';

import {
  formatPaidSplit,
  monthBalances,
  parsePaidSplit,
  payersOf,
  payersText,
  splitCents,
} from '@/domain/expenses';
import {
  accountParts,
  defaultAccountName,
  initialPayerState,
  isUsable,
  parsePercents,
  payersResult,
  resolvePicks,
  type JointAccount,
} from '@/domain/jointAccounts';
import { createTestDb } from '@/test/testDb';

import { addExpense, balancesFor, monthExpenses } from '../expenses';
import {
  addJointAccount,
  canEditJointAccount,
  deleteJointAccount,
  lastPayerKeys,
  loadJointAccounts,
  rememberPayerKeys,
  updateJointAccount,
} from '../jointAccounts';
import { completeTask, createHousehold, createTask, getMe, setPurchaseCost } from '../repo';
import { roomsQuery } from '../queries';
import { members } from '../schema';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const NOW = new Date('2026-12-07T10:00:00Z');
const TODAY = '2026-12-07';
const names: Record<string, string> = { ana: 'Ana', sam: 'Sam', leo: 'Leo' };
const nameOf = (id: string) => names[id] ?? '?';

const pareja: JointAccount = {
  id: 'c1',
  name: 'Cuenta de Ana y Sam',
  memberIds: ['ana', 'sam'],
  percents: null,
};

describe('reparto entre quienes pagaron', () => {
  it('reparte sin perder céntimos', () => {
    expect(splitCents(1000, [1, 1, 1])).toEqual([334, 333, 333]);
    expect(splitCents(4000, [60, 40])).toEqual([2400, 1600]);
    expect(splitCents(100, [0, 0])).toEqual([50, 50]);
  });

  it('guarda y lee «id:céntimos», con dos personas o más', () => {
    expect(formatPaidSplit([{ memberId: 'ana', cents: 4000 }])).toBeNull();
    const raw = formatPaidSplit([
      { memberId: 'ana', cents: 1000 },
      { memberId: 'sam', cents: 2000 },
      { memberId: 'ana', cents: 500 },
    ]);
    expect(raw).toBe('ana:1500,sam:2000');
    expect(parsePaidSplit(raw)).toEqual([
      { memberId: 'ana', cents: 1500 },
      { memberId: 'sam', cents: 2000 },
    ]);
    expect(parsePaidSplit('ana:10')).toBeNull();
    expect(parsePaidSplit('ana:10,sam:x')).toBeNull();
  });

  it('si el reparto no cuadra con el importe, cuenta todo para quien pagó (lo de siempre)', () => {
    expect(
      payersOf({ costCents: 4000, paidBy: 'ana', paidSplit: 'ana:2000,sam:2000' }),
    ).toHaveLength(2);
    expect(payersOf({ costCents: 5000, paidBy: 'ana', paidSplit: 'ana:2000,sam:2000' })).toEqual([
      { memberId: 'ana', cents: 5000 },
    ]);
  });

  it('el saldo suma a cada persona lo que puso (PG4)', () => {
    const b = monthBalances(
      [
        { costCents: 4000, paidBy: 'ana', paidSplit: 'ana:2500,sam:1500' },
        { costCents: 1250, paidBy: 'leo' },
        { costCents: 3600, paidBy: 'ana', paidSplit: 'ana:1800,sam:1800' },
      ],
      ['ana', 'sam', 'leo'],
    );
    expect(b.map((x) => [x.memberId, x.paid, x.balance])).toEqual([
      ['ana', 4300, 1350],
      ['sam', 3300, 350],
      ['leo', 1250, -1700],
    ]);
  });

  it('se lee sin género: el verbo concuerda con cuántas personas pagaron (PG3)', () => {
    expect(payersText([{ memberId: 'leo', cents: 1250 }], nameOf)).toBe('pagó Leo');
    expect(
      payersText(
        [
          { memberId: 'ana', cents: 1800 },
          { memberId: 'sam', cents: 1800 },
        ],
        nameOf,
      ),
    ).toBe('pagaron Ana y Sam a partes iguales');
    expect(
      payersText(
        [
          { memberId: 'ana', cents: 2500 },
          { memberId: 'sam', cents: 1500 },
        ],
        nameOf,
      ),
    ).toBe('pagaron Ana (25,00 €) y Sam (15,00 €)');
  });
});

describe('cuentas conjuntas', () => {
  it('reparte lo pagado con la cuenta según sus titulares (CC3)', () => {
    expect(accountParts(pareja, 4001).map((p) => p.cents)).toEqual([2001, 2000]);
    const porcentaje = { ...pareja, percents: [60, 40] };
    expect(accountParts(porcentaje, 4000).map((p) => p.cents)).toEqual([2400, 1600]);
    expect(parsePercents('60,40', 2)).toEqual([60, 40]);
    expect(parsePercents('60,30', 2)).toBeNull();
    expect(parsePercents('100', 2)).toBeNull();
  });

  it('se combina con personas: parte con la cuenta y parte Leo (CC6)', () => {
    const parts = resolvePicks(
      [
        { key: 'a:c1', cents: 3000 },
        { key: 'm:leo', cents: 1000 },
        { key: 'm:ana', cents: 500 },
      ],
      [pareja],
    );
    expect(parts).toEqual([
      { memberId: 'ana', cents: 2000 },
      { memberId: 'sam', cents: 1500 },
      { memberId: 'leo', cents: 1000 },
    ]);
  });

  it('a partes iguales de entrada; al ajustar, tiene que sumar el total (PG1)', () => {
    expect(payersResult({ keys: ['m:ana', 'm:sam'], amounts: null }, 4000, [])).toMatchObject({
      paidBy: 'ana',
      paidSplit: 'ana:2000,sam:2000',
    });
    expect(
      payersResult(
        { keys: ['m:ana', 'm:sam'], amounts: { 'm:ana': '25', 'm:sam': '15,00' } },
        4000,
        [],
      ),
    ).toMatchObject({ paidSplit: 'ana:2500,sam:1500' });
    expect(
      payersResult(
        { keys: ['m:ana', 'm:sam'], amounts: { 'm:ana': '25', 'm:sam': '10' } },
        4000,
        [],
      ),
    ).toBeNull();
    expect(payersResult({ keys: ['m:leo'], amounts: null }, 4000, [])).toMatchObject({
      paidBy: 'leo',
      paidSplit: null,
    });
    expect(payersResult({ keys: ['a:c1'], amounts: null }, 4000, [pareja])).toMatchObject({
      paidBy: 'ana',
      paidSplit: 'ana:2000,sam:2000',
    });
    expect(payersResult({ keys: [], amounts: null }, 4000, [])).toBeNull();
  });

  it('propone lo último de este móvil si sigue existiendo (CC7)', () => {
    const valid = new Set(['m:ana', 'm:sam', 'a:c1']);
    expect(
      initialPayerState({ payer: 'ana', split: null, last: ['a:c1'], validKeys: valid }),
    ).toEqual({
      keys: ['a:c1'],
      amounts: null,
    });
    expect(
      initialPayerState({ payer: 'ana', split: null, last: ['a:borrada'], validKeys: valid }).keys,
    ).toEqual(['m:ana']);
    // Al corregir un gasto ya apuntado, se abre con lo que puso cada persona.
    const edit = initialPayerState({
      payer: 'ana',
      split: [
        { memberId: 'ana', cents: 2500 },
        { memberId: 'sam', cents: 1500 },
      ],
      last: null,
      validKeys: valid,
    });
    expect(edit).toEqual({
      keys: ['m:ana', 'm:sam'],
      amounts: { 'm:ana': '25,00', 'm:sam': '15,00' },
    });
  });

  it('se archiva si le queda menos de dos titulares en el hogar (CC9)', () => {
    expect(isUsable(pareja, new Set(['ana', 'sam', 'leo']))).toBe(true);
    expect(isUsable(pareja, new Set(['ana', 'leo']))).toBe(false);
    expect(defaultAccountName(['Ana', 'Sam', 'Leo'])).toBe('Cuenta de Ana, Sam y Leo');
  });
});

describe('cuentas conjuntas y gastos en el móvil', () => {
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
    for (const [id, name] of [
      ['sam', 'Sam'],
      ['leo', 'Leo'],
    ]) {
      db.insert(members)
        .values({
          id,
          householdId,
          name,
          color: '#123456',
          isMe: false,
          createdAt: '2026-12-08T00:00:00.000Z',
          updatedAt: '2026-12-08T00:00:00.000Z',
        })
        .run();
    }
    return { db, me };
  }

  it('crea, cambia y borra cuentas; los gastos guardados no cambian (CC8)', () => {
    const { db, me } = setup();
    const id = addJointAccount(
      db,
      { name: ' Cuenta común ', memberIds: [me.id, 'sam'], percents: null },
      NOW,
    );
    expect(loadJointAccounts(db)).toEqual([
      { id, name: 'Cuenta común', memberIds: [me.id, 'sam'], percents: null },
    ]);
    addExpense(
      db,
      {
        spentOn: TODAY,
        concept: 'Compra',
        cents: 4000,
        paidBy: me.id,
        paidSplit: `${me.id}:2000,sam:2000`,
      },
      NOW,
    );
    updateJointAccount(
      db,
      id,
      { name: 'Cuenta común', memberIds: [me.id, 'sam'], percents: [70, 30] },
      NOW,
    );
    deleteJointAccount(db, id, NOW);
    expect(loadJointAccounts(db)).toEqual([]);
    expect(monthExpenses(db, '2026-12')[0].paidSplit).toBe(`${me.id}:2000,sam:2000`);
    expect(() =>
      addJointAccount(db, { name: 'Sola', memberIds: [me.id], percents: null }, NOW),
    ).toThrow('dos titulares');
    expect(() =>
      addJointAccount(db, { name: 'Mal', memberIds: [me.id, 'sam'], percents: [50, 40] }, NOW),
    ).toThrow('sumar 100');
  });

  it('la crean o cambian sus titulares o quien administra el hogar', () => {
    const { db, me } = setup();
    // Ana creó el hogar: administra y puede con cualquiera.
    expect(canEditJointAccount(db, me.id, { memberIds: ['sam', 'leo'] })).toBe(true);
    db.update(members).set({ isMe: false }).run();
    db.update(members).set({ isMe: true }).where(eqId('sam')).run();
    expect(canEditJointAccount(db, 'sam', { memberIds: ['sam', 'leo'] })).toBe(true);
    expect(canEditJointAccount(db, 'sam', { memberIds: [me.id, 'leo'] })).toBe(false);
  });

  it('una compra pagada entre varias cuenta en el saldo de cada una', () => {
    const { db, me } = setup();
    const householdId = getMe(db)!.householdId;
    const roomId = roomsQuery(db).all()[0].id;
    const taskId = createTask(db, {
      householdId,
      roomId,
      intensity: 1,
      today: TODAY,
      now: NOW,
      title: 'Hacer la compra',
      frequencyDays: 7,
    });
    const cid = completeTask(db, {
      taskId,
      memberId: me.id,
      today: TODAY,
      now: NOW,
      cost: { cents: 3000, paidBy: me.id, paidSplit: `${me.id}:1000,sam:2000` },
    });
    const b = balancesFor(db, '2026-12');
    expect(b.find((x) => x.memberId === 'sam')!.paid).toBe(2000);
    expect(() =>
      setPurchaseCost(
        db,
        cid,
        { cents: 3000, paidBy: me.id, paidSplit: `${me.id}:1000,sam:1000` },
        NOW,
      ),
    ).toThrow('sumar el importe');
  });

  it('recuerda lo último elegido en este móvil', () => {
    const { db } = setup();
    expect(lastPayerKeys(db)).toEqual([]);
    rememberPayerKeys(db, ['a:c1', 'm:leo']);
    expect(lastPayerKeys(db)).toEqual(['a:c1', 'm:leo']);
  });
});

const eqId = (id: string) => eq(members.id, id);
