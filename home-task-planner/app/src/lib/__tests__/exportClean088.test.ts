const mockFiles = { list: [] as string[] };
const mockDelete = jest.fn(async (_uri: string, _o?: unknown) => undefined);
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  readDirectoryAsync: async () => mockFiles.list,
  deleteAsync: (uri: string, o?: unknown) => mockDelete(uri, o),
  writeAsStringAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => undefined) }));
jest.mock('expo-notifications', () => ({}));
jest.mock('@/calendar/device', () => ({ eraseCalendar: jest.fn(async () => undefined) }));
jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('@/sync/engine', () => ({
  getSyncState: () => ({ lastSyncAt: null }),
  resetLocalData: jest.fn(),
}));
jest.mock('@/sync/supabase', () => ({ syncConfigured: false }));
jest.mock('@/lib/secrets', () => ({ clearSecrets: jest.fn() }));

// eslint-disable-next-line import/first
import { clearExports } from '../privacy';

describe('exportaciones en la caché (seguridad, 0.88)', () => {
  it('borra las exportaciones anteriores y nada más', async () => {
    mockFiles.list = ['hogarin-datos-2026-12-01.csv', 'hogarin-datos-2026-12-20.json', 'otra.png'];
    await clearExports();
    expect(mockDelete.mock.calls.map((c) => c[0])).toEqual([
      'file:///cache/hogarin-datos-2026-12-01.csv',
      'file:///cache/hogarin-datos-2026-12-20.json',
    ]);
  });
});
