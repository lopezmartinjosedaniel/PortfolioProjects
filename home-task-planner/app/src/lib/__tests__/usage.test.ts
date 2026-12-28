import { completeTask, createHousehold } from '@/db/repo';
import { tasksQuery } from '@/db/queries';
import { members } from '@/db/schema';
import { cleanError, screenName, shouldRotate } from '@/domain/usage';
import { createTestDb } from '@/test/testDb';

import {
  flushUsage,
  pendingUsage,
  resetUsageForTests,
  setUsageConsent,
  track,
  type UsageEvent,
} from '../usage';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const NOW = new Date('2026-12-24T10:00:00Z');
const deps = (send: ((e: UsageEvent[]) => Promise<unknown>) | null = null) => ({
  appVersion: '0.70.0',
  os: 34,
  theme: 'dark' as const,
  bigFont: false,
  send,
});

function setup(send: ((e: UsageEvent[]) => Promise<unknown>) | null = null) {
  const db = createTestDb();
  createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: '2026-12-24',
    now: NOW,
  });
  resetUsageForTests(db, deps(send));
  return db;
}

afterEach(() => resetUsageForTests(null, null));

describe('análisis de uso (0.70)', () => {
  it('sin permiso no se apunta nada (salvo la bienvenida, que espera)', () => {
    const db = setup();
    track('tarea.hecha');
    track('bienvenida.paso1');
    expect(pendingUsage(db)).toEqual([]);
    setUsageConsent(db, true);
    expect(pendingUsage(db).map((e) => e.name)).toEqual(['sesion.inicio', 'bienvenida.paso1']);
  });

  it('decir que no borra lo que esperaba y no apunta más', () => {
    const db = setup();
    track('bienvenida.paso1');
    setUsageConsent(db, false);
    track('tarea.hecha');
    setUsageConsent(db, true);
    expect(pendingUsage(db)).toEqual([]);
  });

  it('marcar una tarea se apunta, con contexto y sin datos del hogar', () => {
    const db = setup();
    setUsageConsent(db, true);
    const task = tasksQuery(db).all()[0];
    completeTask(db, {
      taskId: task.id,
      memberId: membersOf(db)[0],
      today: '2026-12-24',
      now: NOW,
    });
    const done = pendingUsage(db).find((e) => e.name === 'tarea.hecha')!;
    expect(done).toMatchObject({ app_version: '0.70.0', theme: 'dark', people: '1', os: 34 });
    expect(JSON.stringify(pendingUsage(db))).not.toMatch(/Ana|Casa|Fregar/);
  });

  it('envía por lotes y vacía la cola', async () => {
    const sent: UsageEvent[][] = [];
    const db = setup(async (e) => sent.push(e));
    setUsageConsent(db, true);
    track('tarea.creada');
    expect(await flushUsage()).toBe(2);
    expect(sent[0].map((e) => e.name)).toEqual(['sesion.inicio', 'tarea.creada']);
    expect(pendingUsage(db)).toEqual([]);
  });

  it('si el envío falla, la cola se queda', async () => {
    const db = setup(async () => {
      throw new Error('sin red');
    });
    setUsageConsent(db, true);
    track('tarea.creada');
    expect(await flushUsage()).toBe(0);
    expect(pendingUsage(db)).toHaveLength(2);
    await flushUsage();
    await flushUsage();
    expect(pendingUsage(db)).toEqual([]);
  });

  it('pantallas, errores y rotación', () => {
    expect(screenName(['(tabs)', 'index'])).toBe('/hoy');
    expect(screenName(['(tabs)', 'habitaciones'])).toBe('/habitaciones');
    expect(screenName(['tarea', '[id]'])).toBe('/tarea/[id]');
    expect(cleanError('Error: no se pudo «Fregar» "x" 123456\nat foo (a.ts:1)\nbar')).toBe(
      'Error: no se pudo «…» "…" …\nat foo (a.ts:1)',
    );
    expect(shouldRotate('2026-10-01', '2026-12-24')).toBe(false);
    expect(shouldRotate('2026-09-01', '2026-12-01')).toBe(true);
  });
});

function membersOf(db: ReturnType<typeof createTestDb>): string[] {
  return db
    .select({ id: members.id })
    .from(members)
    .all()
    .map((m) => m.id);
}
