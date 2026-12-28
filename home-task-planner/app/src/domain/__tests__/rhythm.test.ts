import { rhythmPlan, slowerFrequency, weeklyMinutesSaved, type RhythmTask } from '../rhythm';

const t = (id: string, frequencyDays: number, extra: Partial<RhythmTask> = {}): RhythmTask => ({
  id,
  title: id,
  roomId: 'r1',
  wholeHouse: false,
  frequencyDays,
  estMinutes: 30,
  oneOff: false,
  recurrence: null,
  afterTaskId: null,
  ...extra,
});

describe('bajar el ritmo (0.95, QD4)', () => {
  it('calcula la nueva frecuencia', () => {
    expect([2, 3, 7, 14, 30, 300].map((d) => slowerFrequency(d, 25))).toEqual([
      3, 4, 9, 19, 40, 365,
    ]);
    expect([2, 7, 30].map((d) => slowerFrequency(d, 50))).toEqual([4, 14, 60]);
  });

  it('no toca diarias, días concretos, encadenadas, puntuales ni otras habitaciones', () => {
    const tasks = [
      t('baño', 7),
      t('fregar', 1),
      t('martes', 7, { recurrence: 'w:1' }),
      t('cadena', 7, { afterTaskId: 'x' }),
      t('una', 7, { oneOff: true }),
      t('otra', 7, { roomId: 'r2' }),
      t('casa', 7, { wholeHouse: true }),
    ];
    expect(rhythmPlan(tasks, null, 25).map((c) => c.id)).toEqual(['baño', 'otra', 'casa']);
    expect(rhythmPlan(tasks, 'r1', 25).map((c) => c.id)).toEqual(['baño']);
  });

  it('dice cuánto se ahorra a la semana', () => {
    const tasks = [t('baño', 7, { estMinutes: 60 })];
    expect(weeklyMinutesSaved(rhythmPlan(tasks, null, 50), tasks)).toBe(30);
  });
});
