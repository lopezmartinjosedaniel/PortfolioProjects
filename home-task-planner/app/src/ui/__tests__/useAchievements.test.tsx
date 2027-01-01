import { act, renderHook } from '@testing-library/react-native';

import { achievementsData, cachedAchievements } from '@/db/achievementsData';

import { ACHIEVEMENTS_DEFER_MS, useAchievements } from '../useAchievements';

jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('@/db/achievementsData', () => ({
  achievementsData: jest.fn(),
  cachedAchievements: jest.fn(),
}));

const compute = achievementsData as jest.Mock;
const cached = cachedAchievements as jest.Mock;

describe('useAchievements (revisión 0.107, RN3 A)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    compute.mockReset();
    cached.mockReset();
  });
  afterEach(() => jest.useRealTimers());

  it('al abrir calcula enseguida y, tras un cambio, espera a la animación del check', async () => {
    compute.mockReturnValue('v1');
    cached.mockReturnValue(null);
    const { result, rerender } = await renderHook(
      ({ n }: { n: number }) => useAchievements('2027-01-01', [n]),
      {
        initialProps: { n: 0 },
      },
    );
    expect(result.current).toBe('v1');
    compute.mockReturnValue('v2');
    const calls = compute.mock.calls.length;
    await rerender({ n: 1 });
    expect(result.current).toBe('v1');
    expect(compute.mock.calls.length).toBe(calls);
    await act(() => jest.advanceTimersByTime(ACHIEVEMENTS_DEFER_MS));
    expect(result.current).toBe('v2');
  });

  it('si ya está calculado para el estado actual, lo usa al momento', async () => {
    compute.mockReturnValue('v1');
    cached.mockReturnValue(null);
    const { result, rerender } = await renderHook(
      ({ n }: { n: number }) => useAchievements('2027-01-01', [n]),
      {
        initialProps: { n: 0 },
      },
    );
    cached.mockReturnValue('listo');
    await rerender({ n: 1 });
    expect(result.current).toBe('listo');
  });
});
