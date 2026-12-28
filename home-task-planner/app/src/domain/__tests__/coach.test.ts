import { coachMessage, type CoachInput } from '../coach';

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

  it('algún día enseña una función que no se usa', () => {
    // 2026-12-15 está a 348 días del 1 de enero: 348 % 4 = 0; el 18 toca consejo.
    const m = coachMessage({ ...base, today: '2026-12-18', usesSteps: false });
    expect(m?.expression).toBe('thinking');
    expect(m?.action?.route).toBe('/ayuda?q=pasos');
    expect(coachMessage({ ...base, today: '2026-12-18' })?.expression).toBe('happy');
  });

  it('el mismo día dice lo mismo y cambia de un día a otro', () => {
    expect(coachMessage(base)?.text).toBe(coachMessage(base)?.text);
    expect(coachMessage({ ...base, today: '2026-12-16' })?.text).not.toBe(coachMessage(base)?.text);
  });
});
