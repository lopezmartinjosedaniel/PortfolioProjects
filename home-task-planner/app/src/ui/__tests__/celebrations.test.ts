import { ALL_DONE_WINDOW_MS } from '@/domain/confetti';

import {
  celebrate,
  celebrateAllDone,
  endBurst,
  noteTouch,
  resetCelebrations,
  useBursts,
} from '../celebrations';

// Lee el estado sin React: useSyncExternalStore no hace falta para comprobar la cola.
jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useSyncExternalStore: (_: unknown, get: () => unknown) => get(),
}));

describe('celebraciones', () => {
  beforeEach(() => {
    resetCelebrations();
    jest.useFakeTimers({ now: 100_000 });
  });
  afterEach(() => jest.useRealTimers());

  it('el estallido de una tarea sale de donde se tocó', () => {
    noteTouch(30, 600);
    celebrate('done');
    expect(useBursts()).toEqual([
      expect.objectContaining({ kind: 'done', origin: { x: 30, y: 600 } }),
    ]);
  });

  it('se quedan como mucho las 3 últimas y se quitan al acabar', () => {
    for (let i = 0; i < 5; i++) celebrate('done');
    const list = useBursts();
    expect(list).toHaveLength(3);
    endBurst(list[0].id);
    expect(useBursts()).toHaveLength(2);
  });

  it('«todo hecho» llueve solo justo después de marcar algo, y una vez', () => {
    celebrateAllDone();
    expect(useBursts()).toHaveLength(0);
    celebrate('done');
    jest.advanceTimersByTime(ALL_DONE_WINDOW_MS - 1);
    celebrateAllDone();
    celebrateAllDone();
    expect(useBursts().map((b) => b.kind)).toEqual(['done', 'allDone']);
  });
});
