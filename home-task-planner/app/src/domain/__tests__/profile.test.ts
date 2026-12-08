import {
  parsePreferences,
  quietAdjust,
  quietWindows,
  suggestReminderTime,
  type DailyRoutine,
} from '../profile';
import { frequencySuggestions, routineSuggestions, suggestedFrequency } from '../suggestions';
import { WEEKDAYS_MASK } from '../time';

const R: DailyRoutine = {
  wakeMinutes: 7 * 60,
  sleepMinutes: 23 * 60,
  awayMask: WEEKDAYS_MASK,
  awayFrom: 9 * 60,
  awayTo: 18 * 60,
  teleworkMask: 0b0000100, // miércoles
};
const MONDAY = '2026-12-07';
const WEDNESDAY = '2026-12-09';
const SATURDAY = '2026-12-12';

describe('horas tranquilas', () => {
  it('no avisa durmiendo ni fuera de casa (salvo teletrabajo)', () => {
    expect(quietWindows(R, MONDAY)).toHaveLength(3);
    expect(quietWindows(R, WEDNESDAY)).toHaveLength(2);
    expect(quietAdjust(10 * 60, R, MONDAY)).toBe(18 * 60);
    expect(quietAdjust(10 * 60, R, WEDNESDAY)).toBe(10 * 60);
    expect(quietAdjust(6 * 60, R, SATURDAY)).toBe(7 * 60);
    expect(quietAdjust(23 * 60 + 30, R, SATURDAY)).toBeNull();
    expect(quietAdjust(10 * 60, null, MONDAY)).toBe(10 * 60);
  });

  it('entiende que se acueste pasada la medianoche', () => {
    const late = { ...R, awayMask: 0, sleepMinutes: 60, wakeMinutes: 9 * 60 };
    expect(quietAdjust(23 * 60, late, SATURDAY)).toBe(23 * 60);
    expect(quietAdjust(2 * 60, late, SATURDAY)).toBe(9 * 60);
  });

  it('sugiere avisar al volver a casa o al rato de levantarse', () => {
    expect(suggestReminderTime(R)).toBe(18 * 60 + 30);
    expect(suggestReminderTime({ ...R, awayMask: 0 })).toBe(8 * 60);
  });

  it('lee las preferencias aunque el JSON esté mal', () => {
    expect(parsePreferences('{"Planchar":"avoid","x":"otro"}')).toEqual({ Planchar: 'avoid' });
    expect(parsePreferences('nope')).toEqual({});
  });
});

describe('sugerencias', () => {
  it('ajusta las frecuencias de plantilla a la exigencia', () => {
    expect(suggestedFrequency(7, 'relaxed')).toBe(11);
    expect(suggestedFrequency(1, 'demanding')).toBe(1);
    const tasks = [
      { id: 'a', title: 'Fregar el suelo', frequencyDays: 7 },
      { id: 'b', title: 'Mi tarea', frequencyDays: 3 },
    ];
    expect(frequencySuggestions(tasks, 'normal')).toEqual([]);
    expect(frequencySuggestions(tasks, 'demanding')).toEqual([
      { taskId: 'a', title: 'Fregar el suelo', from: 7, to: 5 },
    ]);
  });

  it('no toca las frecuencias cambiadas a mano', () => {
    const tasks = [
      { id: 'a', title: 'Fregar el suelo', frequencyDays: 11 }, // la de «relajado»
      { id: 'b', title: 'Limpiar la nevera', frequencyDays: 20 }, // a mano
    ];
    expect(frequencySuggestions(tasks, 'normal')).toEqual([
      { taskId: 'a', title: 'Fregar el suelo', from: 11, to: 7 },
    ]);
  });

  it('propone rutinas con las tareas diarias que existen y no repite', () => {
    const tasks = [
      { id: 'cama', title: 'Hacer la cama' },
      { id: 'platos', title: 'Fregar los platos' },
    ];
    const s = routineSuggestions(R, tasks, []);
    expect(s.map((r) => r.name)).toEqual(['Mañana', 'Antes de cenar']);
    expect(s[0]).toMatchObject({ timeMinutes: 7 * 60 + 15, taskIds: ['cama'] });
    expect(s[1]).toMatchObject({ timeMinutes: 19 * 60, taskIds: ['platos'] });
    expect(routineSuggestions(R, tasks, ['mañana']).map((r) => r.name)).toEqual(['Antes de cenar']);
  });
});
