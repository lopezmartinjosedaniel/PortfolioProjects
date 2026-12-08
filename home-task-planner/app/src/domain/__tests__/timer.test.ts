import { elapsedMs, estimateMinutes, formatClock, median, minutesFromMs } from '../timer';

describe('temporizador', () => {
  const start = 1_000_000;

  it('cuenta desde el inicio, aunque la app se haya cerrado', () => {
    expect(elapsedMs({ startedAt: start, pausedAt: null, pausedMs: 0 }, start + 90_000)).toBe(
      90_000,
    );
  });

  it('descuenta las pausas cerradas', () => {
    expect(elapsedMs({ startedAt: start, pausedAt: null, pausedMs: 30_000 }, start + 90_000)).toBe(
      60_000,
    );
  });

  it('se detiene mientras está en pausa', () => {
    const t = { startedAt: start, pausedAt: start + 40_000, pausedMs: 10_000 };
    expect(elapsedMs(t, start + 40_000)).toBe(30_000);
    expect(elapsedMs(t, start + 999_000)).toBe(30_000);
  });

  it('nunca es negativo', () => {
    expect(elapsedMs({ startedAt: start, pausedAt: null, pausedMs: 0 }, start - 5)).toBe(0);
  });

  it('formatea el reloj', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(754_000)).toBe('12:34');
    expect(formatClock(3_723_000)).toBe('1:02:03');
  });

  it('redondea a minutos, como mínimo 1', () => {
    expect(minutesFromMs(10_000)).toBe(1);
    expect(minutesFromMs(89_000)).toBe(1);
    expect(minutesFromMs(91_000)).toBe(2);
    expect(minutesFromMs(25 * 60_000)).toBe(25);
  });
});

describe('duración estimada', () => {
  it('calcula la mediana', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });

  it('sin mediciones usa el valor por intensidad', () => {
    expect(estimateMinutes([], 1)).toBe(10);
    expect(estimateMinutes([], 3)).toBe(45);
  });

  it('usa la mediana de las últimas 5 mediciones', () => {
    expect(estimateMinutes([20, 22, 18, 30, 21, 1], 2)).toBe(21);
    expect(estimateMinutes([12], 3)).toBe(12);
  });

  it('ignora mediciones de más de 3× la mediana', () => {
    // Mediana de todas = 20; 120 se guarda pero no cuenta.
    expect(estimateMinutes([120, 20, 19, 21], 2)).toBe(20);
  });
});
