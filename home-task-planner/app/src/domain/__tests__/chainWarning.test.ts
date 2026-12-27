import { askGroupText, blocks, chainTag, isChainWaiting, waitsFor } from '../chainWarning';

const v = (o: Partial<Parameters<typeof chainTag>[0]> & { id: string }) => ({
  title: o.id,
  afterTaskId: null,
  waiting: false,
  doneTodayId: null,
  status: 'upcoming',
  ...o,
});

describe('aviso de encadenadas (0.80)', () => {
  const lavadora = v({ id: 'lav', title: 'Poner la lavadora', status: 'overdue' });
  const tender = v({ id: 'ten', title: 'Tender la ropa', afterTaskId: 'lav', waiting: true });
  const all = [lavadora, tender];

  it('la que espera sabe a cuál', () => {
    expect(waitsFor(tender, all)?.id).toBe('lav');
    expect(waitsFor({ ...tender, waiting: false }, all)).toBeNull();
    expect(waitsFor({ ...tender, doneTodayId: 'c' }, all)).toBeNull();
    expect(waitsFor(lavadora, all)).toBeNull();
  });

  it('la anterior bloquea solo si toca o está vencida', () => {
    expect(blocks(lavadora, all).map((x) => x.id)).toEqual(['ten']);
    expect(blocks({ ...lavadora, status: 'upcoming' }, all)).toEqual([]);
    expect(blocks({ ...lavadora, doneTodayId: 'c' }, all)).toEqual([]);
  });

  it('etiquetas', () => {
    expect(chainTag(tender, all)).toEqual({ kind: 'wait', text: 'Espera a «Poner la lavadora»' });
    expect(chainTag(lavadora, all)).toEqual({ kind: 'block', text: 'Bloquea «Tender la ropa»' });
    const otra = v({ id: 'pl', afterTaskId: 'lav', waiting: true });
    expect(chainTag(lavadora, [...all, otra])?.text).toBe('Bloquea 2 tareas');
    // Con la anterior hecha, la que toca dice de cuál va después (0.80.3).
    expect(chainTag({ ...tender, waiting: false }, all)).toEqual({
      kind: 'after',
      text: 'Después de «Poner la lavadora»',
    });
    expect(chainTag({ ...tender, waiting: false, doneTodayId: 'c' }, all)).toBeNull();
  });

  it('texto para el grupo', () => {
    expect(askGroupText('Poner la lavadora', 'Tender la ropa')).toContain(
      '«Tender la ropa» va después',
    );
  });

  it('sin vista: espera si la anterior no se ha hecho después de ella', () => {
    expect(isChainWaiting(null, null)).toBe(true);
    expect(isChainWaiting('2026-12-20', null)).toBe(false);
    expect(isChainWaiting('2026-12-20', '2026-12-21')).toBe(true);
    expect(isChainWaiting('2026-12-22', '2026-12-21')).toBe(false);
  });
});
