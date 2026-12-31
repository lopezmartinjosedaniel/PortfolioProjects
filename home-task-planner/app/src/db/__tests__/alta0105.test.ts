import { isNull } from 'drizzle-orm';

import { addOnboardingAppliances } from '../appliances';
import { ownerMemberId } from '../admin';
import { addOfflineMember } from '../offline';
import { getMe } from '../repo';
import { createHousehold } from '../repo';
import { appliances, members, rooms, tasks } from '../schema';
import {
  applianceTemplates,
  DEFAULT_COUNTS,
  ONBOARDING_APPLIANCES,
  otherNames,
  planPreview,
  planRooms,
  taskKey,
  withoutOff,
} from '@/domain/onboarding';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const TODAY = '2026-12-31';
const NOW = new Date('2026-12-31T10:00:00Z');

describe('alta en 5 pasos (0.105, lienzo de UX 46.2)', () => {
  it('AL1 C: nombres opcionales, sin vacíos, repetidos ni el tuyo', () => {
    expect(otherNames(['Sam', ' ', 'sam', 'Ana', 'Leo '], 'ana')).toEqual(['Sam', 'Leo']);
  });

  it('AL2 A: el catálogo del alta no ofrece «Otro aparato» y suma su mantenimiento', () => {
    expect(ONBOARDING_APPLIANCES.some((k) => k.id === 'otro')).toBe(false);
    const t = applianceTemplates(['lavavajillas', 'nada']);
    expect(t.map((x) => x.title)).toEqual([
      'Limpiar el filtro del lavavajillas',
      'Lavavajillas en vacío con limpiador',
    ]);
  });

  it('AL3 A: las tareas apagadas no se crean y la vista previa baja', () => {
    const plan = planRooms(DEFAULT_COUNTS, [], 'normal', 2);
    const off = new Set([taskKey(plan[0].name, plan[0].tasks[0].title)]);
    const kept = withoutOff(plan, off);
    expect(kept[0].tasks).toHaveLength(plan[0].tasks.length - 1);
    expect(kept).toHaveLength(plan.length);
    expect(planPreview(kept, 2).tasks).toBe(planPreview(plan, 2).tasks - 1);
  });

  it('crea el hogar con personas sin móvil y aparatos en su habitación', () => {
    const db = createTestDb();
    const plan = withoutOff(planRooms({ cocina: 1, salon: 1 }, [], 'normal', 3), new Set());
    createHousehold(db, {
      name: 'Casa',
      myName: 'Ana',
      roomTypes: [],
      plan,
      today: TODAY,
      now: NOW,
    });
    for (const n of otherNames(['Sam', 'Leo'], 'Ana')) addOfflineMember(db, n, NOW);
    addOnboardingAppliances(db, ['lavavajillas', 'aire'], TODAY, NOW);

    const people = db.select().from(members).where(isNull(members.deletedAt)).all();
    expect(people.map((p) => p.name).sort()).toEqual(['Ana', 'Leo', 'Sam']);
    const roomById = new Map(
      db
        .select()
        .from(rooms)
        .all()
        .map((r) => [r.id, r.type]),
    );
    const kinds = db.select().from(appliances).all();
    expect(kinds.find((a) => a.kind === 'lavavajillas')?.roomId).toBeDefined();
    expect(roomById.get(kinds.find((a) => a.kind === 'lavavajillas')!.roomId!)).toBe('cocina');
    expect(roomById.get(kinds.find((a) => a.kind === 'aire')!.roomId!)).toBe('salon');
    const titles = db
      .select()
      .from(tasks)
      .where(isNull(tasks.deletedAt))
      .all()
      .map((t) => t.title);
    expect(titles).toContain('Limpiar el filtro del lavavajillas');
  });

  it('quien crea el hogar sigue siendo la dueña aunque todo se cree en el mismo instante', () => {
    // El desempate por id es aleatorio: se repite para cubrir los dos órdenes.
    for (let i = 0; i < 30; i++) {
      const db = createTestDb();
      createHousehold(db, {
        name: 'Casa',
        myName: 'Ana',
        roomTypes: ['cocina'],
        today: TODAY,
        now: NOW,
      });
      addOfflineMember(db, 'Sam', NOW);
      addOfflineMember(db, 'Leo', NOW);
      expect(ownerMemberId(db)).toBe(getMe(db)!.id);
    }
  });
});
