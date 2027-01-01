import {
  ACHIEVEMENTS_DATES_KEY,
  achievementsData,
  noteAchievementDates,
} from '../achievementsData';
import {
  clearHouseChallenge,
  houseChallengeOptions,
  houseChallengeState,
  startHouseChallenge,
} from '../houseChallenge';
import { addOfflineMember } from '../offline';
import { getLocal } from '../personalRepo';
import { roomsQuery } from '../queries';
import { completeTask, createHousehold, createTask, getMe } from '../repo';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const NOW = new Date('2026-12-07T10:00:00Z');
const TODAY = '2026-12-07';

function setup() {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina', 'bano'],
    today: TODAY,
    now: NOW,
  });
  const [r1, r2] = roomsQuery(db).all();
  const base = { householdId, intensity: 1 as const, today: TODAY, now: NOW, frequencyDays: 3 };
  const a = createTask(db, { ...base, roomId: r1.id, title: 'Platos' });
  const b = createTask(db, { ...base, roomId: r2.id, title: 'Lavabo' });
  return { db, a, b };
}

describe('reto del hogar (0.107, GM3 B)', () => {
  it('se elige, cuenta lo que hace cualquiera y se deja', () => {
    const { db, a, b } = setup();
    expect(houseChallengeState(db, TODAY)).toBeNull();
    expect(houseChallengeOptions(db).map((o) => o.def.id)).toEqual(['casa']);
    startHouseChallenge(db, 'casa', TODAY, NOW);
    const sam = addOfflineMember(db, 'Sam', NOW);
    completeTask(db, { taskId: a, memberId: sam, today: TODAY, now: NOW });
    expect(houseChallengeState(db, TODAY)).toMatchObject({ value: 1, target: 2, done: false });
    completeTask(db, { taskId: b, memberId: getMe(db)!.id, today: TODAY, now: NOW });
    expect(houseChallengeState(db, TODAY)?.done).toBe(true);
    clearHouseChallenge(db, NOW);
    expect(houseChallengeState(db, TODAY)).toBeNull();
  });
});

describe('logros con fecha (0.107, LG2 A y GM4 A)', () => {
  it('saca el día de cada nivel de los registros y apunta los que no se saben', () => {
    const { db } = setup();
    const data = achievementsData(db, TODAY);
    expect(data.week).toHaveLength(7);
    expect(data.since).toBe(TODAY);
    // Con una sola persona no salen los logros de varias.
    expect(data.list.some((p) => p.family.id === 'gracias')).toBe(false);
    noteAchievementDates(db, ['aldia:3'], TODAY);
    noteAchievementDates(db, ['aldia:3'], '2026-12-09');
    expect(JSON.parse(getLocal(db, ACHIEVEMENTS_DATES_KEY)!)).toEqual({ 'aldia:3': TODAY });
  });
});
