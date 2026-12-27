import { CALENDAR_ENABLED_KEY } from '@/domain/calendarSync';
import { getLocal, setLocal } from '@/db/personalRepo';
import { completeTask, createHousehold, getMe } from '@/db/repo';
import { members } from '@/db/schema';
import { createTestDb } from '@/test/testDb';
import { desiredCalendarEvents } from '@/calendar/plan';
import { buildReminderPlan } from '@/notifications/reminderPlan';

import { loadPlanInputs } from '../snapshot';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const mockDb = { current: null as ReturnType<typeof createTestDb> | null };
const mockReplace = jest.fn(async (_plan: unknown[]) => undefined);
const mockSyncCalendar = jest.fn(async (_events: unknown[]) => undefined);
const mockPermission = jest.fn(async () => true);
const mockWidget = jest.fn();
jest.mock('@/db/client', () => ({
  get db() {
    return mockDb.current;
  },
}));
jest.mock('@/sync/manager', () => ({ syncNow: jest.fn(async () => undefined) }));
jest.mock('@/notifications/schedule', () => ({
  replaceScheduledReminders: (p: unknown[], _level?: string) => mockReplace(p),
}));
const mockRecord = jest.fn();
jest.mock('@/calendar/device', () => ({
  hasCalendarPermission: () => mockPermission(),
  syncCalendarEvents: (e: unknown[]) => mockSyncCalendar(e),
  recordCalendarResult: (r: unknown) => mockRecord(r),
}));
jest.mock('@/widget/WidgetBridge', () => ({ refreshWidget: (d: string) => mockWidget(d) }));

// eslint-disable-next-line import/first
import { refreshInBackground } from '../refresh';

const TODAY = '2026-12-09';
const NOW = new Date('2026-12-09T07:00:00');

function setup() {
  const db = createTestDb();
  createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina', 'bano'],
    today: '2026-11-01',
    now: new Date('2026-11-01T10:00:00Z'),
  });
  db.update(members)
    .set({ defaultReminderMinutes: 9 * 60 })
    .run();
  return db;
}

describe('poner al día en segundo plano (0.82)', () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockSyncCalendar.mockClear();
    mockWidget.mockClear();
    mockPermission.mockResolvedValue(true);
  });

  it('sin hogar no hace nada', async () => {
    mockDb.current = createTestDb();
    expect(loadPlanInputs(mockDb.current, TODAY, NOW)).toBeNull();
    expect(await refreshInBackground(NOW)).toBe(false);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('programa los mismos avisos que la app abierta y redibuja el widget', async () => {
    mockDb.current = setup();
    const inputs = loadPlanInputs(mockDb.current, TODAY, NOW)!;
    const plan = buildReminderPlan(inputs.reminders);
    expect(plan.length).toBeGreaterThan(0);
    expect(await refreshInBackground(NOW)).toBe(true);
    expect(mockReplace).toHaveBeenCalledWith(plan);
    expect(mockWidget).toHaveBeenCalledWith(TODAY);
    // Calendario desactivado: no se toca.
    expect(mockSyncCalendar).not.toHaveBeenCalled();
  });

  it('pone al día el calendario si está activado; sin permiso, lo desactiva', async () => {
    const db = setup();
    mockDb.current = db;
    setLocal(db, CALENDAR_ENABLED_KEY, '1');
    const desired = desiredCalendarEvents(loadPlanInputs(db, TODAY, NOW)!.calendar);
    expect(desired.length).toBeGreaterThan(0);
    await refreshInBackground(NOW);
    expect(mockSyncCalendar).toHaveBeenCalledWith(desired);

    mockPermission.mockResolvedValue(false);
    await refreshInBackground(NOW);
    expect(mockSyncCalendar).toHaveBeenCalledTimes(1);
    expect(getLocal(db, CALENDAR_ENABLED_KEY)).toBeNull();
  });

  it('lo hecho en otro móvil quita su aviso y su evento al ponerse al día', () => {
    const db = setup();
    const before = loadPlanInputs(db, TODAY, NOW)!;
    const first = desiredCalendarEvents(before.calendar).find((e) => e.key.endsWith(TODAY))!;
    const taskId = first.key.split(':')[0];
    completeTask(db, { taskId, memberId: getMe(db)!.id, today: TODAY, now: NOW });
    const after = loadPlanInputs(db, TODAY, NOW)!;
    expect(desiredCalendarEvents(after.calendar).some((e) => e.key === first.key)).toBe(false);
    expect(buildReminderPlan(after.reminders).some((r) => r.id === `t:${taskId}:${TODAY}`)).toBe(
      false,
    );
  });
});
