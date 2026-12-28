import {
  blockingProblems,
  brandOf,
  checkSummary,
  noticeChecks,
  type CheckInput,
} from '../noticeCheck';

const ok: CheckInput = {
  permission: 'granted',
  canAskAgain: true,
  remindersOn: true,
  exact: true,
  batteryOptimized: false,
  channelsOff: [],
  scheduled: 4,
  next: 'hoy a las 18:00',
  brand: 'other',
};

describe('comprobar avisos (0.89, QA2)', () => {
  it('todo en orden', () => {
    const items = noticeChecks(ok);
    expect(items.every((i) => i.state === 'ok')).toBe(true);
    expect(checkSummary(items)).toBe('Todo en orden: los avisos deberían llegar.');
    expect(blockingProblems(items)).toEqual([]);
  });

  it('sin permiso y con ahorro de batería: dos problemas que bloquean, con su botón', () => {
    const items = noticeChecks({
      ...ok,
      permission: 'denied',
      canAskAgain: false,
      batteryOptimized: true,
      brand: 'xiaomi',
    });
    expect(blockingProblems(items)).toEqual(['permission', 'battery']);
    expect(items.find((i) => i.id === 'permission')!.action!.kind).toBe('appSettings');
    expect(items.find((i) => i.id === 'battery')!.body).toContain('Xiaomi');
  });

  it('canales apagados, sin hora exacta y sin hora por defecto avisan pero no bloquean', () => {
    const items = noticeChecks({
      ...ok,
      exact: false,
      remindersOn: false,
      channelsOff: ['Peticiones entre la casa'],
    });
    expect(blockingProblems(items)).toEqual([]);
    expect(checkSummary(items)).toBe('3 cosas pueden impedir que lleguen.');
    expect(items.find((i) => i.id === 'channels')!.title).toBe('Canal «Peticiones entre la casa»');
  });

  it('sin saber la batería, no sale esa fila', () => {
    expect(noticeChecks({ ...ok, batteryOptimized: null }).some((i) => i.id === 'battery')).toBe(
      false,
    );
  });

  it('reconoce la marca', () => {
    expect(brandOf('Xiaomi')).toBe('xiaomi');
    expect(brandOf('POCO')).toBe('xiaomi');
    expect(brandOf('samsung')).toBe('samsung');
    expect(brandOf('HONOR')).toBe('huawei');
    expect(brandOf('OnePlus')).toBe('oppo');
    expect(brandOf('Google')).toBe('other');
    expect(brandOf(null)).toBe('other');
  });
});
