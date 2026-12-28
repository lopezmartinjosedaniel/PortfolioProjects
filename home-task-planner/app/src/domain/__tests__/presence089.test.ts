import { staleDays, staleLabel } from '../presence';

const T = '2026-12-28'; // lunes
const luis = { id: 'luis', userId: 'u-luis', seenOn: '2026-12-24', seenHidden: false };

describe('quién lleva días sin conectar (0.89, QA3)', () => {
  it('avisa desde 3 días', () => {
    expect(staleDays(luis, 'ana', false, T)).toBe(4);
    expect(staleDays({ ...luis, seenOn: '2026-12-26' }, 'ana', false, T)).toBeNull();
    expect(staleDays({ ...luis, seenOn: '2026-12-25' }, 'ana', false, T)).toBe(3);
  });

  it('no avisa de mí, de quien no tiene móvil, de quien lo oculta ni si lo oculto yo', () => {
    expect(staleDays(luis, 'luis', false, T)).toBeNull();
    expect(staleDays({ ...luis, userId: null }, 'ana', false, T)).toBeNull();
    expect(staleDays({ ...luis, seenHidden: true }, 'ana', false, T)).toBeNull();
    expect(staleDays(luis, 'ana', true, T)).toBeNull();
    expect(staleDays({ ...luis, seenOn: null }, 'ana', false, T)).toBeNull();
    expect(staleDays({ ...luis, seenOn: 'basura' }, 'ana', false, T)).toBeNull();
  });

  it('dice el día de la semana o los días', () => {
    expect(staleLabel('2026-12-24', T)).toBe('Sin conectar desde el jueves');
    expect(staleLabel('2026-12-10', T)).toBe('Sin conectar desde hace 18 días');
  });
});
