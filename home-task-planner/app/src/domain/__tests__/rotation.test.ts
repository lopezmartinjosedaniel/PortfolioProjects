import { loadPoints, memberLoads, pickAssignee, recordLoad, type LoadRecord } from '../rotation';

const TODAY = '2026-12-20';
const ana = { id: 'ana', joinedOn: '2026-11-01' };
const luis = { id: 'luis', joinedOn: '2026-11-01' };

const rec = (over: Partial<LoadRecord>): LoadRecord => ({
  doneOn: TODAY,
  minutes: 10,
  intensity: 1,
  memberIds: ['ana'],
  ...over,
});

describe('carga', () => {
  it('multiplica minutos por el factor de intensidad', () => {
    expect(recordLoad({ minutes: 40, intensity: 1 })).toBe(40);
    expect(recordLoad({ minutes: 40, intensity: 2 })).toBe(50);
    expect(recordLoad({ minutes: 40, intensity: 3 })).toBe(60);
  });

  it('suma los últimos 14 días; las conjuntas cuentan enteras para cada uno', () => {
    const loads = memberLoads(
      [ana, luis],
      [
        rec({ minutes: 20 }),
        rec({ minutes: 40, intensity: 2, memberIds: ['ana', 'luis'] }),
        rec({ doneOn: '2026-12-07', minutes: 30 }), // día 14 hacia atrás: cuenta
        rec({ doneOn: '2026-12-06', minutes: 999 }), // fuera de la ventana
      ],
      TODAY,
    );
    expect(loads.get('ana')).toBe(20 + 50 + 30);
    expect(loads.get('luis')).toBe(50);
  });

  it('una persona nueva se escala a 14 días', () => {
    const nuevo = { id: 'nuevo', joinedOn: '2026-12-19' }; // 2 días en el hogar
    const loads = memberLoads([nuevo], [rec({ minutes: 10, memberIds: ['nuevo'] })], TODAY);
    expect(loads.get('nuevo')).toBe(70);
  });

  it('convierte la carga en puntos', () => {
    expect(loadPoints(144)).toBe(14);
    expect(loadPoints(145)).toBe(15);
  });
});

describe('rotación', () => {
  const none = new Map<string, string>();

  it('asigna a quien menos carga lleva', () => {
    const loads = new Map([
      ['ana', 300],
      ['luis', 200],
    ]);
    expect(pickAssignee(['ana', 'luis'], loads, none)).toBe('luis');
  });

  it('con menos de un 15 % de diferencia, a quien la hizo hace más tiempo', () => {
    const loads = new Map([
      ['ana', 210],
      ['luis', 200],
    ]);
    const last = new Map([
      ['luis', '2026-12-18'],
      ['ana', '2026-12-10'],
    ]);
    expect(pickAssignee(['ana', 'luis'], loads, last)).toBe('ana');
    // Si nunca la hizo, va primero.
    expect(pickAssignee(['ana', 'luis'], loads, new Map([['ana', '2026-12-10']]))).toBe('luis');
  });

  it('empate total: el orden de la lista', () => {
    const loads = new Map([
      ['ana', 0],
      ['luis', 0],
    ]);
    expect(pickAssignee(['ana', 'luis'], loads, none)).toBe('ana');
  });

  it('sin candidatos no asigna', () => {
    expect(pickAssignee([], new Map(), none)).toBeNull();
  });
});
