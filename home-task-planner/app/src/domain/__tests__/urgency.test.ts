import {
  daysBetween,
  daysOverdue,
  nextDueDate,
  roomCleanliness,
  urgency,
  urgencyLevel,
} from '../urgency';

const d = (iso: string) => new Date(`${iso}T12:00:00`);

describe('daysBetween', () => {
  it('cuenta días naturales sin importar la hora', () => {
    expect(daysBetween(new Date('2026-12-06T23:50:00'), new Date('2026-12-07T00:10:00'))).toBe(1);
  });
});

describe('urgency', () => {
  it('es 0 justo después de hacerla', () => {
    expect(urgency(d('2026-12-07'), 7, d('2026-12-07'))).toBe(0);
  });

  it('es 1 el día que toca', () => {
    expect(urgency(d('2026-11-30'), 7, d('2026-12-07'))).toBe(1);
  });

  it('supera 1 cuando está vencida', () => {
    expect(urgency(d('2026-11-28'), 7, d('2026-12-07'))).toBeCloseTo(9 / 7);
  });

  it('una tarea sin historial toca hoy', () => {
    expect(urgency(null, 3, d('2026-12-07'))).toBe(1);
  });

  it('rechaza frecuencias no positivas', () => {
    expect(() => urgency(d('2026-12-01'), 0, d('2026-12-07'))).toThrow(RangeError);
  });
});

describe('urgencyLevel', () => {
  it.each([
    [0.2, 'low'],
    [0.49, 'low'],
    [0.5, 'mid'],
    [0.79, 'mid'],
    [0.8, 'high'],
    [1, 'high'],
    [1.5, 'overdue'],
  ] as const)('%p → %p', (value, level) => {
    expect(urgencyLevel(value)).toBe(level);
  });

  it('una vencida es roja aunque su barra no pase del 100 % (puntuales, encadenadas)', () => {
    expect(urgencyLevel(1, true)).toBe('overdue');
  });
});

describe('daysOverdue', () => {
  it('cuenta los días de retraso', () => {
    expect(daysOverdue(d('2026-11-28'), 7, d('2026-12-07'))).toBe(2);
  });

  it('es 0 si no está vencida', () => {
    expect(daysOverdue(d('2026-12-05'), 7, d('2026-12-07'))).toBe(0);
  });
});

describe('nextDueDate', () => {
  it('suma la frecuencia a la fecha completada', () => {
    expect(nextDueDate(d('2026-12-07'), 3)).toEqual(d('2026-12-10'));
  });

  it('la fecha fijada en el calendario manda', () => {
    expect(nextDueDate(d('2026-12-07'), 3, d('2026-12-12'))).toEqual(d('2026-12-12'));
  });
});

describe('roomCleanliness', () => {
  it('limita la urgencia de las vencidas a 100 %', () => {
    expect(roomCleanliness([2, 0])).toBe(0.5);
  });

  it('una habitación sin tareas está al 100 %', () => {
    expect(roomCleanliness([])).toBe(1);
  });
});
