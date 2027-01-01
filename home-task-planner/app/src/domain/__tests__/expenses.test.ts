import {
  balanceLine,
  formatEuros,
  monthBalances,
  monthLabel,
  monthOf,
  effectiveShares,
  parseEuros,
  parseShares,
  settleUp,
  shiftMonth,
} from '../expenses';

describe('importes', () => {
  it('lee euros con coma o punto', () => {
    expect(parseEuros('42,50')).toBe(4250);
    expect(parseEuros('42.5')).toBe(4250);
    expect(parseEuros(' 7 € ')).toBe(700);
    expect(parseEuros('0,1')).toBe(10);
    expect(parseEuros('0')).toBeNull();
    expect(parseEuros('')).toBeNull();
    expect(parseEuros('1,234')).toBeNull();
    expect(parseEuros('abc')).toBeNull();
    expect(parseEuros('10001')).toBeNull();
  });

  it('formatea en euros', () => {
    expect(formatEuros(4250)).toBe('42,50 €');
    expect(formatEuros(5)).toBe('0,05 €');
    expect(formatEuros(123456)).toBe('1.234,56 €');
    expect(formatEuros(-1230, true)).toBe('−12,30 €');
    expect(formatEuros(1230, true)).toBe('+12,30 €');
    expect(formatEuros(0, true)).toBe('0,00 €');
  });

  it('meses', () => {
    expect(monthOf('2026-12-14')).toBe('2026-12');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(monthLabel('2026-03')).toBe('marzo de 2026');
  });
});

describe('saldo del mes', () => {
  it('reparte a partes iguales y el saldo es lo pagado menos la parte', () => {
    const b = monthBalances(
      [
        { costCents: 6000, paidBy: 'ana' },
        { costCents: 3000, paidBy: 'luis' },
        { costCents: null, paidBy: null },
      ],
      ['ana', 'luis'],
    );
    expect(b).toEqual([
      { memberId: 'ana', paid: 6000, share: 4500, balance: 1500 },
      { memberId: 'luis', paid: 3000, share: 4500, balance: -1500 },
    ]);
    expect(settleUp(b)).toEqual([{ from: 'luis', to: 'ana', cents: 1500 }]);
  });

  it('los céntimos sobrantes cuadran y los saldos suman 0', () => {
    const b = monthBalances([{ costCents: 1000, paidBy: 'a' }], ['a', 'b', 'c']);
    expect(b.map((x) => x.share)).toEqual([334, 333, 333]);
    expect(b.reduce((s, x) => s + x.balance, 0)).toBe(0);
    expect(settleUp(b)).toEqual([
      { from: 'b', to: 'a', cents: 333 },
      { from: 'c', to: 'a', cents: 333 },
    ]);
  });

  it('sin compras, todo a 0; sin personas, nada', () => {
    expect(monthBalances([], ['a', 'b']).every((x) => x.balance === 0)).toBe(true);
    expect(settleUp(monthBalances([], ['a', 'b']))).toEqual([]);
    expect(monthBalances([{ costCents: 100, paidBy: 'a' }], [])).toEqual([]);
  });

  it('reparto en porcentajes y pagos entre personas', () => {
    const b = monthBalances(
      [
        { costCents: 1000, paidBy: 'a' },
        { costCents: 300, paidBy: 'b', toMemberId: 'a' },
      ],
      ['a', 'b'],
      { a: 70, b: 30 },
    );
    expect(b).toEqual([
      { memberId: 'a', paid: 700, share: 700, balance: 0 },
      { memberId: 'b', paid: 300, share: 300, balance: 0 },
    ]);
    expect(effectiveShares(['a', 'b'], null)).toEqual([50, 50]);
    // Alguien que no está en el reparto guardado no paga nada; si nadie suma, a partes iguales.
    expect(effectiveShares(['a', 'b', 'c'], { a: 50, b: 50 })).toEqual([50, 50, 0]);
    expect(effectiveShares(['c'], { a: 100 })).toEqual([100]);
    expect(parseShares('{"a":60,"b":40}')).toEqual({ a: 60, b: 40 });
    for (const bad of [null, '', 'x', '[]', '{"a":-1}', '{}']) expect(parseShares(bad)).toBeNull();
  });
});

describe('fila «Gastos» de Hogar (0.106, MV2 A)', () => {
  const names: Record<string, string> = { ana: 'Ana', sam: 'Sam', leo: 'Leo' };
  const nameOf = (id: string) => names[id];

  it('lo que me deben o debo, visto desde quien mira', () => {
    expect(balanceLine([{ from: 'sam', to: 'ana', cents: 1200 }], 'ana', nameOf)).toBe(
      'Sam te debe 12,00 €',
    );
    expect(balanceLine([{ from: 'ana', to: 'sam', cents: 450 }], 'ana', nameOf)).toBe(
      'Debes 4,50 € a Sam',
    );
    expect(
      balanceLine(
        [
          { from: 'sam', to: 'ana', cents: 1000 },
          { from: 'leo', to: 'ana', cents: 500 },
        ],
        'ana',
        nameOf,
      ),
    ).toBe('Te deben 15,00 €');
  });

  it('si no me toca, el primer pago entre otras personas; si no hay, al día', () => {
    expect(balanceLine([{ from: 'leo', to: 'sam', cents: 300 }], 'ana', nameOf)).toBe(
      'Leo debe 3,00 € a Sam',
    );
    expect(balanceLine([], 'ana', nameOf)).toBe('Cuentas al día');
  });
});
