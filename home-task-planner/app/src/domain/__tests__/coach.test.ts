import { coachMessage, coachQuiet, type CoachInput } from '../coach';

const base: CoachInput = {
  name: 'Ana',
  today: '2026-12-15',
  hour: 9,
  pending: 3,
  pendingMinutes: 25,
  overdue: [],
  doneToday: 0,
  vacation: false,
  usesSteps: true,
  usesRoutines: true,
};

describe('Hogarín anima', () => {
  it('saluda según la hora con lo que queda', () => {
    const m = coachMessage(base);
    expect(m?.expression).toBe('happy');
    expect(m?.text).toMatch(/^¡Buenos días/);
    expect(m?.text).toContain('3 tareas, unos 25 min');
    expect(coachMessage({ ...base, hour: 22 })?.text).toMatch(/Buenas noches/);
  });

  it('con muchas vencidas propone empezar por la más corta', () => {
    const m = coachMessage({
      ...base,
      overdue: [
        { id: 'a', title: 'Horno', estMinutes: 45 },
        { id: 'b', title: 'Plantas', estMinutes: 5 },
        { id: 'c', title: 'Baño', estMinutes: 30 },
      ],
    });
    expect(m).toEqual({
      expression: 'worried',
      text: 'Hay 3 pendientes de días atrás. ¿Empezamos por la más corta (5 min)?',
      action: { label: 'Ver «Plantas»', taskId: 'b' },
    });
  });

  it('anima cuando ya se ha hecho algo y calla si no queda nada o hay vacaciones', () => {
    expect(coachMessage({ ...base, doneToday: 2 })?.expression).toBe('wink');
    expect(coachMessage({ ...base, pending: 0 })).toBeNull();
    expect(coachMessage({ ...base, vacation: true })).toBeNull();
  });

  it('un día de cada diez enseña una función que no se usa', () => {
    // 2026-12-15 está a 348 días del 1 de enero; el 20 (353, 353 % 10 = 3) toca consejo.
    const m = coachMessage({ ...base, today: '2026-12-20', usesSteps: false });
    expect(m?.expression).toBe('thinking');
    expect(m?.action?.route).toBe('/ayuda?q=pasos');
    expect(coachMessage({ ...base, today: '2026-12-20' })?.action?.route).toBe('/habitaciones');
  });

  it('menos a menudo (0.103): saludo uno de cada tres días y vencidas uno de cada dos', () => {
    expect(coachMessage({ ...base, today: '2026-12-16' })).toBeNull();
    expect(coachMessage({ ...base, today: '2026-12-17' })).toBeNull();
    expect(coachMessage({ ...base, today: '2026-12-18' })?.expression).toBe('happy');
    const overdue = [
      { id: 'a', title: 'Horno', estMinutes: 45 },
      { id: 'b', title: 'Plantas', estMinutes: 5 },
      { id: 'c', title: 'Baño', estMinutes: 30 },
    ];
    // 2026-12-17 es el día 350 (par): toca; el 16 (349) calla.
    expect(coachMessage({ ...base, overdue, today: '2026-12-17' })?.expression).toBe('worried');
    expect(coachMessage({ ...base, overdue, today: '2026-12-16' })).toBeNull();
    const days = Array.from({ length: 30 }, (_, i) =>
      coachMessage({ ...base, today: `2027-01-${String(i + 1).padStart(2, '0')}` as never }),
    );
    expect(days.filter(Boolean).length).toBeLessThanOrEqual(13);
  });

  it('al cerrarlo calla tres días', () => {
    expect(coachQuiet('2026-12-15', '2026-12-15')).toBe(true);
    expect(coachQuiet('2026-12-15', '2026-12-17')).toBe(true);
    expect(coachQuiet('2026-12-15', '2026-12-18')).toBe(false);
    expect(coachQuiet(null, '2026-12-15')).toBe(false);
    expect(coachQuiet('raro', '2026-12-15')).toBe(false);
  });

  it('el mismo día dice lo mismo y cambia de un día en que sale a otro', () => {
    expect(coachMessage(base)?.text).toBe(coachMessage(base)?.text);
    expect(coachMessage({ ...base, today: '2026-12-18' })?.text).not.toBe(coachMessage(base)?.text);
  });
});
