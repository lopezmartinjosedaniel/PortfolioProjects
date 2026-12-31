import { and, eq, isNull } from 'drizzle-orm';

import {
  APPLIANCE_LIMITS,
  cleanField,
  kindOf,
  parseSeen,
  WARRANTY_SEEN_KEY,
} from '@/domain/appliances';
import type { ISODate } from '@/domain/dates';
import { isDay } from '@/sync/sanity';
import { newId } from '@/lib/id';

import { getLocal, setLocal } from './personalRepo';
import { createTask, deleteTask, getHousehold, setTaskCategory, setTaskMinutes } from './repo';
import { appliances, rooms, tasks } from './schema';
import type { Db } from './types';

export type ApplianceFields = {
  name?: string | null;
  roomId?: string | null;
  brand?: string | null;
  model?: string | null;
  boughtOn?: string | null;
  warrantyUntil?: string | null;
  note?: string | null;
};

function clean(fields: ApplianceFields) {
  const out: Record<string, string | null> = {};
  if ('brand' in fields) out.brand = cleanField(fields.brand, APPLIANCE_LIMITS.brand);
  if ('model' in fields) out.model = cleanField(fields.model, APPLIANCE_LIMITS.model);
  if ('note' in fields) {
    const note = (fields.note ?? '').trim().slice(0, APPLIANCE_LIMITS.note);
    out.note = note ? note : null;
  }
  for (const k of ['boughtOn', 'warrantyUntil'] as const) {
    if (!(k in fields)) continue;
    const v = fields[k];
    if (v != null && !isDay(v)) throw new RangeError('Fecha no válida');
    out[k] = v ?? null;
  }
  if ('roomId' in fields) out.roomId = fields.roomId ?? null;
  if ('name' in fields) {
    const name = cleanField(fields.name, APPLIANCE_LIMITS.name);
    if (!name) throw new Error('Ponle un nombre');
    out.name = name;
  }
  return out;
}

/** Añade un aparato y crea sus tareas del catálogo (normales, de su habitación). */
export function addAppliance(
  db: Db,
  input: ApplianceFields & { kind: string; roomId: string; today: ISODate; now: Date },
): string {
  const household = getHousehold(db);
  if (!household) throw new Error('No hay hogar');
  const kind = kindOf(input.kind);
  const fields = clean({ ...input, name: input.name ?? kind.name });
  const iso = input.now.toISOString();
  const id = newId();
  db.transaction((tx) => {
    const t = tx as unknown as Db;
    t.insert(appliances)
      .values({
        id,
        householdId: household.id,
        kind: kind.id,
        name: fields.name!,
        roomId: input.roomId,
        brand: fields.brand ?? null,
        model: fields.model ?? null,
        boughtOn: fields.boughtOn ?? null,
        warrantyUntil: fields.warrantyUntil ?? null,
        note: fields.note ?? null,
        createdAt: iso,
        updatedAt: iso,
      })
      .run();
    for (const task of kind.tasks) {
      const taskId = createTask(t, {
        householdId: household.id,
        roomId: input.roomId,
        title: task.title,
        frequencyDays: task.frequencyDays,
        intensity: task.minutes >= 30 ? 2 : 1,
        today: input.today,
        now: input.now,
      });
      setTaskMinutes(t, taskId, task.minutes, input.now);
      setTaskCategory(t, taskId, 'mantenimiento', input.now);
      t.update(tasks).set({ applianceId: id, updatedAt: iso }).where(eq(tasks.id, taskId)).run();
    }
  });
  return id;
}

export function updateAppliance(db: Db, id: string, fields: ApplianceFields, now: Date) {
  db.update(appliances)
    .set({ ...clean(fields), updatedAt: now.toISOString() })
    .where(eq(appliances.id, id))
    .run();
}

/** Quita el aparato; con `withTasks`, también sus tareas (si no, se quedan como tareas sueltas). */
export function deleteAppliance(db: Db, id: string, now: Date, withTasks = true): number {
  const iso = now.toISOString();
  const own = applianceTasks(db, id);
  db.transaction((tx) => {
    const t = tx as unknown as Db;
    for (const task of own) {
      if (withTasks) deleteTask(t, task.id, now);
      else
        t.update(tasks)
          .set({ applianceId: null, updatedAt: iso })
          .where(eq(tasks.id, task.id))
          .run();
    }
    t.update(appliances).set({ deletedAt: iso, updatedAt: iso }).where(eq(appliances.id, id)).run();
  });
  return own.length;
}

export function listAppliances(db: Db) {
  return db
    .select()
    .from(appliances)
    .where(isNull(appliances.deletedAt))
    .orderBy(appliances.name)
    .all();
}

export function applianceTasks(db: Db, id: string) {
  return db
    .select()
    .from(tasks)
    .where(and(eq(tasks.applianceId, id), isNull(tasks.deletedAt)))
    .orderBy(tasks.frequencyDays)
    .all();
}

/** Garantía vista (por aparato y fecha: si cambia la fecha, se vuelve a avisar). */
export function markWarrantySeen(db: Db, id: string, until: string) {
  const seen = parseSeen(getLocal(db, WARRANTY_SEEN_KEY));
  setLocal(db, WARRANTY_SEEN_KEY, JSON.stringify([...seen, `${id}:${until}`]));
}

/**
 * Aparatos marcados en el alta (0.105, lienzo 46.2, AL2 A): cada uno en la primera habitación de
 * las suyas que haya (o en la primera de la casa), con su mantenimiento.
 */
export function addOnboardingAppliances(
  db: Db,
  kinds: readonly string[],
  today: ISODate,
  now: Date,
) {
  const list = db
    .select({ id: rooms.id, type: rooms.type })
    .from(rooms)
    .where(isNull(rooms.deletedAt))
    .orderBy(rooms.sortOrder)
    .all();
  if (list.length === 0) return;
  for (const id of kinds) {
    const kind = kindOf(id);
    const room = kind.rooms.map((t) => list.find((r) => r.type === t)).find(Boolean) ?? list[0];
    addAppliance(db, { kind: kind.id, roomId: room.id, today, now });
  }
}
