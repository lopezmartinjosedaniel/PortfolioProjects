import { eq, sql } from 'drizzle-orm';

import { SYNCED_TABLES } from '@/db/migrations';
import { doneOnQuery, tasksQuery } from '@/db/queries';
import { completeTask, createHousehold, getHousehold, getMe, renameRoom } from '@/db/repo';
import { members, rooms } from '@/db/schema';
import type { Db } from '@/db/types';
import { createTestDb } from '@/test/testDb';

import {
  applyRemote,
  collectOutbox,
  enqueueAll,
  pendingChanges,
  resetLocalData,
  syncOnce,
  type SyncRow,
  type SyncTransport,
} from '../engine';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const TODAY = '2026-12-07';
const T = (minute: number) => new Date(Date.UTC(2026, 11, 7, 10, minute));

/** Servidor falso con las mismas reglas que el de Supabase: gana el último cambio. */
class FakeServer {
  rows = new Map<string, SyncRow>();
  clock = 0;
  key(table: string, row: Record<string, unknown>) {
    const pk = SYNCED_TABLES.find((t) => t.name === table)!.pk;
    return `${table}|${pk.map((c) => row[c]).join('|')}`;
  }
  transport(userId: string): SyncTransport {
    return {
      push: async (rows) => {
        for (const r of rows) {
          const k = this.key(r.table, r.row);
          const existing = this.rows.get(k);
          if (existing && !('updated_at' in r.row)) continue;
          if (existing && String(existing.row.updated_at) >= String(r.row.updated_at)) continue;
          const row: Record<string, unknown> = {
            ...r.row,
            server_updated_at: String(++this.clock).padStart(8, '0'),
          };
          // Como en Supabase, cada persona-de-una-hecha guarda su hogar.
          if (r.table === 'completion_members') {
            row.household_id = this.rows.get(`completions|${String(r.row.completion_id)}`)?.row
              .household_id;
          }
          // El servidor es quien fija el usuario de cada persona.
          if (r.table === 'members') row.user_id = existing?.row.user_id ?? userId;
          this.rows.set(k, { table: r.table, row });
        }
      },
      // Por páginas de 3 filas (como sync_pull_page, 0.90.4): así todas las pruebas las recorren.
      pull: async (householdId, cursor, page) => {
        const all = [...this.rows.values()].filter(
          (r) =>
            (r.table === 'households' ? r.row.id : r.row.household_id) === householdId &&
            (cursor === null || String(r.row.server_updated_at) > cursor),
        );
        const from = typeof page === 'number' ? page : 0;
        const rows = all.slice(from, from + 3);
        const next = from + 3 < all.length ? from + 3 : null;
        return { rows, cursor: String(this.clock).padStart(8, '0'), next };
      },
    };
  }
  /** Lo que hace accept_invite: añade a la persona con su usuario. */
  addMember(row: Record<string, unknown>) {
    this.rows.set(this.key('members', row), {
      table: 'members',
      row: { ...row, server_updated_at: String(++this.clock).padStart(8, '0') },
    });
  }
}

function device(name: string) {
  return { db: createTestDb(), userId: `user-${name}` };
}

function setupPair() {
  const server = new FakeServer();
  const a = device('ana');
  createHousehold(a.db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['cocina'],
    today: TODAY,
    now: T(0),
  });
  a.db.update(members).set({ userId: a.userId }).run();
  const b = device('luis');
  return { server, a, b };
}

async function join(
  server: FakeServer,
  a: ReturnType<typeof device>,
  b: ReturnType<typeof device>,
) {
  await syncOnce(a.db, server.transport(a.userId), a.userId);
  server.addMember({
    id: 'm-luis',
    household_id: getHousehold(a.db)!.id,
    name: 'Luis',
    color: '#3B5BA9',
    user_id: b.userId,
    default_reminder_minutes: null,
    created_at: T(1).toISOString(),
    updated_at: T(1).toISOString(),
    deleted_at: null,
  });
  // Luis aún no tiene el hogar: lo dice la invitación.
  await syncOnce(b.db, server.transport(b.userId), b.userId, {
    householdId: getHousehold(a.db)!.id,
  });
  await syncOnce(a.db, server.transport(a.userId), a.userId);
}

describe('cola de cambios', () => {
  it('los triggers apuntan cada cambio local, sin duplicados al recogerlos', () => {
    const { a } = setupPair();
    expect(pendingChanges(a.db)).toBeGreaterThan(0);
    const roomId = a.db.select().from(rooms).get()!.id;
    renameRoom(a.db, roomId, 'Cocina grande', T(2));
    renameRoom(a.db, roomId, 'Cocina', T(3));
    const { rows } = collectOutbox(a.db, 1000);
    expect(rows.filter((r) => r.table === 'rooms')).toHaveLength(1);
    // «is_me» es solo de este móvil.
    expect(rows.find((r) => r.table === 'members')!.row).not.toHaveProperty('is_me');
  });

  it('los cambios bajados del servidor no vuelven a la cola', () => {
    const { a } = setupPair();
    a.db.run(sql`DELETE FROM outbox`);
    const room = a.db.select().from(rooms).get()!;
    applyRemote(
      a.db,
      [{ table: 'rooms', row: { ...snake(room), name: 'Remota', updated_at: T(9).toISOString() } }],
      a.userId,
    );
    expect(a.db.select().from(rooms).get()!.name).toBe('Remota');
    expect(pendingChanges(a.db)).toBe(0);
  });

  it('no guarda filas con una fecha mal formada (seguridad 0.90.3)', () => {
    const { a } = setupPair();
    const household = getHousehold(a.db)!;
    const absence = (id: string, end: string) => ({
      table: 'absences',
      row: {
        id,
        household_id: household.id,
        member_id: null,
        start_date: '2026-12-01',
        end_date: end,
        created_at: T(1).toISOString(),
        updated_at: T(1).toISOString(),
        deleted_at: null,
      },
    });
    applyRemote(a.db, [absence('mala', 'zzzz'), absence('buena', '2026-12-05')], a.userId);
    const ids = (a.db.all(sql`SELECT id FROM absences`) as { id: string }[]).map((r) => r.id);
    expect(ids).toEqual(['buena']);
  });
});

describe('sincronización entre dos móviles', () => {
  it('el segundo móvil recibe el hogar entero y se reconoce a sí mismo', async () => {
    const { server, a, b } = setupPair();
    await join(server, a, b);
    expect(getHousehold(b.db)?.name).toBe('Casa');
    expect(tasksQuery(b.db).all()).toHaveLength(tasksQuery(a.db).all().length);
    expect(getMe(b.db)?.name).toBe('Luis');
    expect(getMe(a.db)?.name).toBe('Ana');
    expect(a.db.select().from(members).all()).toHaveLength(2);
  });

  it('lo que hace uno aparece en el otro, también las conjuntas', async () => {
    const { server, a, b } = setupPair();
    await join(server, a, b);
    const platos = tasksQuery(b.db)
      .all()
      .find((t) => t.title === 'Fregar los platos')!;
    completeTask(b.db, {
      taskId: platos.id,
      memberId: getMe(b.db)!.id,
      today: TODAY,
      now: T(5),
      together: true,
    });
    await syncOnce(b.db, server.transport(b.userId), b.userId);
    await syncOnce(a.db, server.transport(a.userId), a.userId);
    const done = doneOnQuery(a.db, TODAY)
      .all()
      .filter((d) => d.taskId === platos.id)
      .map((d) => d.memberId)
      .sort();
    expect(done).toEqual([getMe(a.db)!.id, 'm-luis'].sort());
    expect(pendingChanges(a.db)).toBe(0);
  });

  it('si los dos cambian lo mismo, gana el cambio más reciente', async () => {
    const { server, a, b } = setupPair();
    await join(server, a, b);
    const roomId = a.db.select().from(rooms).get()!.id;
    renameRoom(b.db, roomId, 'Cocina de Luis', T(20));
    renameRoom(a.db, roomId, 'Cocina de Ana', T(10));
    await syncOnce(b.db, server.transport(b.userId), b.userId);
    await syncOnce(a.db, server.transport(a.userId), a.userId);
    await syncOnce(b.db, server.transport(b.userId), b.userId);
    const name = (db: Db) => db.select().from(rooms).where(eq(rooms.id, roomId)).get()!.name;
    expect(name(a.db)).toBe('Cocina de Luis');
    expect(name(b.db)).toBe('Cocina de Luis');
  });

  it('un hogar creado antes de conectar se sube entero', async () => {
    const { server, a } = setupPair();
    a.db.run(sql`DELETE FROM outbox`);
    enqueueAll(a.db);
    await syncOnce(a.db, server.transport(a.userId), a.userId);
    expect([...server.rows.values()].filter((r) => r.table === 'tasks')).toHaveLength(
      tasksQuery(a.db).all().length,
    );
  });

  it('no baja nada de otro hogar', async () => {
    const { server, a } = setupPair();
    await syncOnce(a.db, server.transport(a.userId), a.userId);
    const eva = device('eva');
    createHousehold(eva.db, {
      name: 'Otra',
      myName: 'Eva',
      roomTypes: ['bano'],
      today: TODAY,
      now: T(0),
    });
    await syncOnce(eva.db, server.transport(eva.userId), eva.userId);
    expect(
      eva.db
        .select()
        .from(members)
        .all()
        .map((m) => m.name),
    ).toEqual(['Eva']);
  });

  it('borrar los datos locales deja el móvil vacío', () => {
    const { a } = setupPair();
    resetLocalData(a.db);
    expect(getHousehold(a.db)).toBeUndefined();
    expect(pendingChanges(a.db)).toBe(0);
  });
});

function snake(obj: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(obj).map(([k, v]) => [
      k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`),
      typeof v === 'boolean' ? Number(v) : v,
    ]),
  );
}
