import { addDays, diffDays, formatLongDate, formatRelativeDay, toISODate } from '../dates';
import {
  defaultMinutes,
  dueDate,
  dueStatus,
  frequencyLabel,
  overdueDays,
  postponeBy,
  type TaskSchedule,
} from '../schedule';
import { ROOM_TEMPLATES, roomTemplate } from '../templates';

const base: TaskSchedule = {
  frequencyDays: 7,
  lastDone: null,
  pinnedDate: null,
  postponedUntil: null,
};

describe('fechas', () => {
  it('suma días cruzando meses', () => {
    expect(addDays('2026-11-28', 5)).toBe('2026-12-03');
  });
  it('calcula diferencias', () => {
    expect(diffDays('2026-12-07', '2026-12-10')).toBe(3);
    expect(diffDays('2026-12-10', '2026-12-07')).toBe(-3);
  });
  it('formatea en castellano', () => {
    expect(formatLongDate('2026-12-07')).toBe('Lunes, 7 de diciembre');
    expect(formatRelativeDay('2026-12-08', '2026-12-07')).toBe('mañana');
    expect(formatRelativeDay('2026-12-06', '2026-12-07')).toBe('ayer');
    expect(formatRelativeDay('2026-12-10', '2026-12-07')).toBe('el jueves');
    expect(formatRelativeDay('2026-12-20', '2026-12-07')).toBe('el 20 dic');
  });
  it('convierte Date a fecha local', () => {
    expect(toISODate(new Date(2026, 11, 7, 23, 59))).toBe('2026-12-07');
  });
});

describe('dueDate', () => {
  it('sin historial toca el día de creación', () => {
    expect(dueDate(base, '2026-12-07')).toBe('2026-12-07');
  });
  it('última vez + frecuencia', () => {
    expect(dueDate({ ...base, lastDone: '2026-12-01' }, '2026-11-01')).toBe('2026-12-08');
  });
  it('el aplazamiento retrasa la fecha', () => {
    expect(
      dueDate({ ...base, lastDone: '2026-11-28', postponedUntil: '2026-12-09' }, '2026-11-01'),
    ).toBe('2026-12-09');
  });
  it('un aplazamiento anterior a la fecha natural no la adelanta', () => {
    expect(
      dueDate({ ...base, lastDone: '2026-12-06', postponedUntil: '2026-12-08' }, '2026-11-01'),
    ).toBe('2026-12-13');
  });
  it('la fecha fijada manda sobre todo', () => {
    expect(
      dueDate(
        { ...base, lastDone: '2026-12-06', postponedUntil: '2026-12-20', pinnedDate: '2026-12-10' },
        '2026-11-01',
      ),
    ).toBe('2026-12-10');
  });
});

describe('estado y retraso', () => {
  it('clasifica vencida, hoy y próxima', () => {
    expect(dueStatus('2026-12-05', '2026-12-07')).toBe('overdue');
    expect(dueStatus('2026-12-07', '2026-12-07')).toBe('today');
    expect(dueStatus('2026-12-08', '2026-12-07')).toBe('upcoming');
  });
  it('cuenta días de retraso', () => {
    expect(overdueDays('2026-12-05', '2026-12-07')).toBe(2);
    expect(overdueDays('2026-12-09', '2026-12-07')).toBe(0);
  });
  it('aplaza desde hoy y exige al menos un día', () => {
    expect(postponeBy(3, '2026-12-07')).toBe('2026-12-10');
    expect(() => postponeBy(0, '2026-12-07')).toThrow(RangeError);
  });
});

describe('textos y estimaciones', () => {
  it.each([
    [1, 'Diaria'],
    [3, 'Cada 3 días'],
    [7, 'Semanal'],
    [14, 'Cada 2 semanas'],
    [30, 'Mensual'],
  ])('frecuencia %p → %p', (days, label) => {
    expect(frequencyLabel(days)).toBe(label);
  });
  it('minutos por intensidad', () => {
    expect([defaultMinutes(1), defaultMinutes(2), defaultMinutes(3)]).toEqual([10, 25, 45]);
  });
});

describe('plantillas', () => {
  it('todas las tareas tienen frecuencia e intensidad válidas', () => {
    for (const room of ROOM_TEMPLATES) {
      for (const task of room.tasks) {
        expect(task.frequencyDays).toBeGreaterThan(0);
        expect([1, 2, 3]).toContain(task.intensity);
      }
    }
  });
  it('busca por tipo', () => {
    expect(roomTemplate('bano').name).toBe('Baño');
  });
});
