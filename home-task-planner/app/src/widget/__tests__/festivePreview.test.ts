const mockSet = jest.fn((..._a: unknown[]) => true);
const mockRemove = jest.fn((..._a: unknown[]) => true);
const mockCreate = jest.fn(async (..._a: unknown[]) => ({ base64Image: 'iVBOR' }));
const mockLocal = new Map<string, string>();

jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('@/db/personalRepo', () => ({
  getLocal: (_db: unknown, k: string) => mockLocal.get(k) ?? null,
  setLocal: (_db: unknown, k: string, v: string | null) =>
    v === null ? mockLocal.delete(k) : mockLocal.set(k, v),
}));
jest.mock('@/lib/androidExtras', () => ({
  setWidgetPreview: (...a: unknown[]) => mockSet(...a),
  removeWidgetPreview: (...a: unknown[]) => mockRemove(...a),
}));

import { TurboModuleRegistry } from 'react-native';

import type { WidgetData } from '@/db/widgetData';

import { PREVIEW_KEY, previewData, previewKey, syncWidgetPreviews } from '../festivePreview';

const data = (costume: WidgetData['costume']): WidgetData => ({
  kind: 'ready',
  costume,
  greeting: costume ? '¡Felices fiestas!' : null,
  mascot: 'happy',
  pending: [],
  done: [],
  vacation: false,
  streak: 3,
  pendingMinutes: 0,
  doneMinutes: 0,
});

beforeEach(() => {
  mockLocal.clear();
  jest.clearAllMocks();
  jest
    .spyOn(TurboModuleRegistry, 'get')
    .mockImplementation(() => ({ createPreview: mockCreate }) as never);
});

describe('previsualización de los widgets en fiestas (0.105.1)', () => {
  it('los datos de ejemplo llevan la fiesta y nada de la casa', () => {
    const d = previewData('Hoy', 'christmas', '¡Felices fiestas!', undefined);
    expect(d.costume).toBe('christmas');
    expect(d.kind === 'ready' && d.pending[0].title).toBe('Fregar los platos');
    expect(previewKey(data(null))).toBe('fija');
    expect(previewKey(data('christmas'))).toBe('christmas|');
  });

  it('en fiestas pone las tres una sola vez; al acabar vuelve a la imagen fija', async () => {
    await syncWidgetPreviews(data('christmas'));
    expect(mockCreate).toHaveBeenCalledTimes(3);
    expect(mockSet.mock.calls.map((c) => c[0])).toEqual(['Hoy', 'Racha', 'Tiempo']);
    expect(mockLocal.get(PREVIEW_KEY)).toBe('christmas|');

    await syncWidgetPreviews(data('christmas'));
    expect(mockCreate).toHaveBeenCalledTimes(3);

    await syncWidgetPreviews(data(null));
    expect(mockRemove).toHaveBeenCalledTimes(3);
    expect(mockLocal.has(PREVIEW_KEY)).toBe(false);
  });

  it('sin fiesta y sin nada puesto, no toca nada', async () => {
    await syncWidgetPreviews(data(null));
    expect(mockRemove).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('si Android lo rechaza por ir muy seguido, lo reintenta en el siguiente dibujo', async () => {
    mockSet.mockReturnValueOnce(false);
    await syncWidgetPreviews(data('halloween'));
    expect(mockLocal.has(PREVIEW_KEY)).toBe(false);
    await syncWidgetPreviews(data('halloween'));
    expect(mockLocal.get(PREVIEW_KEY)).toBe('halloween|');
  });
});
