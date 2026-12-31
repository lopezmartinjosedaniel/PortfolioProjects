import { buildAssignWorld } from '../assignWorld';
import { addOfflineMember } from '../offline';
import { roomsQuery, tasksQuery } from '../queries';
import { completeTask, createHousehold, createTask, getMe } from '../repo';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

/** RF2 (0.105): quien hizo la anterior de la cadena gana el empate de la siguiente. */
const NOW = new Date('2026-12-07T10:00:00Z');
const TODAY = '2026-12-07';

it('en el desempate, tender cuenta para quien puso la lavadora', () => {
  const db = createTestDb();
  const householdId = createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: TODAY,
    now: NOW,
  });
  const me = getMe(db)!;
  const sam = addOfflineMember(db, 'Sam', NOW);
  const roomId = roomsQuery(db).all()[0].id;
  const base = { householdId, roomId, intensity: 1 as const, today: TODAY, now: NOW };
  const wash = createTask(db, { ...base, title: 'Lavadora', frequencyDays: 7 });
  const hang = createTask(db, {
    ...base,
    title: 'Tender',
    frequencyDays: 7,
    after: { taskId: wash, days: 1 },
  });
  completeTask(db, { taskId: wash, memberId: sam, today: TODAY, now: NOW });
  const row = tasksQuery(db)
    .all()
    .find((t) => t.id === hang)!;
  const chain = buildAssignWorld(db, TODAY).context(row).chain!;
  expect(chain.get(sam)).toBeGreaterThan(0);
  expect(chain.get(me.id) ?? 0).toBe(0);
});
