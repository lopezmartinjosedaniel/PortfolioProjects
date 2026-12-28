const mockLocal: Record<string, string | null> = {};
jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('@/db/personalRepo', () => ({
  setLocal: (_db: unknown, k: string, v: string | null) => {
    mockLocal[k] = v;
  },
  getLocal: (_db: unknown, k: string) => mockLocal[k] ?? null,
}));
const mockCalendars: { list: Record<string, unknown>[] } = { list: [] };
const mockCal = {
  getCalendarsAsync: jest.fn(async () => mockCalendars.list),
  createCalendarAsync: jest.fn(async (_d: Record<string, unknown>) => 'nuevo'),
  updateCalendarAsync: jest.fn(async () => 'x'),
  createEventAsync: jest.fn(async (_c: string, _d: Record<string, unknown>) => 'ev1'),
  updateEventAsync: jest.fn(async () => undefined),
  deleteEventAsync: jest.fn(async () => undefined),
  deleteCalendarAsync: jest.fn(async () => undefined),
  getCalendarPermissionsAsync: jest.fn(async () => ({ granted: true })),
};
jest.mock('expo-calendar/legacy', () => ({
  EntityTypes: { EVENT: 'event' },
  CalendarAccessLevel: { OWNER: 'owner' },
  getCalendarsAsync: () => mockCal.getCalendarsAsync(),
  createCalendarAsync: (d: Record<string, unknown>) => mockCal.createCalendarAsync(d),
  updateCalendarAsync: (...a: unknown[]) => (mockCal.updateCalendarAsync as jest.Mock)(...a),
  createEventAsync: (c: string, d: Record<string, unknown>) => mockCal.createEventAsync(c, d),
  updateEventAsync: (...a: unknown[]) => (mockCal.updateEventAsync as jest.Mock)(...a),
  deleteEventAsync: (...a: unknown[]) => (mockCal.deleteEventAsync as jest.Mock)(...a),
  deleteCalendarAsync: (...a: unknown[]) => (mockCal.deleteCalendarAsync as jest.Mock)(...a),
  getCalendarPermissionsAsync: () => mockCal.getCalendarPermissionsAsync(),
}));

// eslint-disable-next-line import/first
import type { PlannedEvent } from '@/domain/calendarSync';

// eslint-disable-next-line import/first
import { eraseCalendar, syncCalendarEvents } from '../device';

const allDay: PlannedEvent = {
  key: 't1:2026-12-28',
  taskId: 't1',
  title: 'Bajar la basura',
  notes: '',
  date: '2026-12-28',
  startMinutes: null,
  minutes: 5,
};

beforeEach(() => {
  for (const k of Object.keys(mockLocal)) delete mockLocal[k];
  mockCalendars.list = [];
  jest.clearAllMocks();
});

describe('calendario del móvil (0.85.1)', () => {
  it('crea el calendario «Hogarín» visible y sincronizado', async () => {
    await syncCalendarEvents([allDay]);
    expect(mockCal.createCalendarAsync).toHaveBeenCalledWith(
      expect.objectContaining({ isVisible: true, isSynced: true }),
    );
    expect(mockLocal['calendario.id']).toBe('nuevo');
  });

  it('si ya estaba creado oculto, lo hace visible', async () => {
    mockCalendars.list = [
      {
        id: 'h',
        title: 'Hogarín',
        source: { isLocalAccount: true },
        isVisible: true,
        isSynced: false,
      },
    ];
    await syncCalendarEvents([allDay]);
    expect(mockCal.createCalendarAsync).not.toHaveBeenCalled();
    expect(mockCal.updateCalendarAsync).toHaveBeenCalledWith('h', {
      isVisible: true,
      isSynced: true,
    });
  });

  it('las de todo el día van a medianoche UTC del día que toca', async () => {
    await syncCalendarEvents([allDay]);
    const details = mockCal.createEventAsync.mock.calls[0][1];
    expect(details.allDay).toBe(true);
    expect(details.timeZone).toBe('UTC');
    expect((details.startDate as Date).toISOString()).toBe('2026-12-28T00:00:00.000Z');
    expect((details.endDate as Date).toISOString()).toBe('2026-12-29T00:00:00.000Z');
  });

  it('no toca un calendario elegido de otra cuenta', async () => {
    mockLocal['calendario.id'] = 'g';
    mockCalendars.list = [
      {
        id: 'g',
        title: 'Casa',
        source: { isLocalAccount: false },
        isVisible: false,
        isSynced: false,
      },
    ];
    await syncCalendarEvents([allDay]);
    expect(mockCal.updateCalendarAsync).not.toHaveBeenCalled();
    expect(mockCal.createEventAsync.mock.calls[0][0]).toBe('g');
  });
});

describe('borrar los datos de este móvil (seguridad, sexta fase)', () => {
  it('quita los eventos y el calendario «Hogarín», pero no otros calendarios', async () => {
    mockLocal['calendario.eventos'] = JSON.stringify({ k: { id: 'ev9', sig: 'x' } });
    mockCalendars.list = [
      { id: 'h', title: 'Hogarín', source: { isLocalAccount: true } },
      { id: 'g', title: 'Casa', source: { isLocalAccount: false } },
    ];
    await eraseCalendar();
    expect(mockCal.deleteEventAsync).toHaveBeenCalledWith('ev9');
    expect(mockCal.deleteCalendarAsync).toHaveBeenCalledTimes(1);
    expect(mockCal.deleteCalendarAsync).toHaveBeenCalledWith('h');
  });
});
