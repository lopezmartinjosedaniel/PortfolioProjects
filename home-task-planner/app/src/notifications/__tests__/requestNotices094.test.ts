import { setLocal } from '@/db/personalRepo';
import { roomsQuery } from '@/db/queries';
import { createHousehold, createTask, getMe } from '@/db/repo';
import { members, taskRequests } from '@/db/schema';
import type { createTestDb } from '@/test/testDb';

const mockSchedule = jest.fn(async (_req: unknown) => 'id');
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4, LOW: 2 },
  AndroidNotificationVisibility: { SECRET: 3 },
  scheduleNotificationAsync: (req: unknown) => mockSchedule(req),
}));
jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));
jest.mock('@/db/client', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  db: require('@/test/testDb').createTestDb(),
}));

// eslint-disable-next-line import/first
import { db as mockDb } from '@/db/client';
// eslint-disable-next-line import/first
import { notifyNewRequests, REQUEST_NOTICES_KEY } from '../requestNotices';

const db = mockDb as unknown as ReturnType<typeof createTestDb>;
const NOW = new Date('2026-12-28T10:00:00Z');

function ask(id: string) {
  const me = getMe(db)!;
  db.insert(taskRequests)
    .values({
      id,
      householdId: me.householdId,
      taskId: taskId,
      fromMemberId: 'luis',
      toMemberId: me.id,
      status: 'open',
      expiresAt: '2026-12-29T10:00:00.000Z',
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString(),
    })
    .run();
}

let taskId = '';

beforeAll(() => {
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: '2026-12-28',
    now: NOW,
  });
  db.insert(members)
    .values({
      id: 'luis',
      householdId,
      name: 'Luis',
      color: '#3B5BA9',
      isMe: false,
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString(),
    })
    .run();
  taskId = createTask(db, {
    householdId,
    roomId: roomsQuery(db).all()[0].id,
    title: 'Fregar',
    frequencyDays: 1,
    intensity: 1,
    today: '2026-12-28',
    now: NOW,
  });
});

describe('avisos de peticiones (0.94, QC4)', () => {
  it('avisan, y apagados no avisan pero las dan por avisadas', () => {
    notifyNewRequests(NOW); // primera vez: solo apunta lo que hay
    ask('p1');
    notifyNewRequests(NOW);
    expect(mockSchedule).toHaveBeenCalledTimes(1);

    setLocal(db, REQUEST_NOTICES_KEY, 'off');
    ask('p2');
    notifyNewRequests(NOW);
    expect(mockSchedule).toHaveBeenCalledTimes(1);

    setLocal(db, REQUEST_NOTICES_KEY, null);
    notifyNewRequests(NOW);
    expect(mockSchedule).toHaveBeenCalledTimes(1);
  });
});
