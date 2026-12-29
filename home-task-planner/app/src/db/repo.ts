import { and, count, desc, eq, gt, isNull, max, ne } from 'drizzle-orm';

import { formatSeason } from '@/domain/season';
import type { TaskCategory } from '@/domain/categories';
import { canChain, validAfterDays } from '@/domain/chains';
import { checkSplit, MAX_COST_CENTS } from '@/domain/expenses';
import { isDayPart, type DayPart } from '@/domain/dayPart';
import { parsePreferences } from '@/domain/profile';
import { approxFrequency, formatRecurrence, parseRecurrence } from '@/domain/recurrence';
import { estimateMinutes } from '@/domain/timer';
import { typicalMinutes } from '@/domain/typicalMinutes';
import { roomTemplate, type Intensity, type RoomType } from '@/domain/templates';
import type { ISODate } from '@/domain/dates';
import type { PlannedRoom } from '@/domain/onboarding';
import { newId } from '@/lib/id';
import { track } from '@/lib/usage';

import {
  completionMembers,
  completions,
  households,
  members,
  profiles,
  rooms,
  tasks,
} from './schema';
import { closeRequestsForTask } from './requests';
import { clearSteps, removeSteps, setTaskSteps } from './steps';
import { assignPending, jointParticipants, reassignTask } from './sharing';
import type { Db } from './types';

const stamp = (now: Date) => {
  const iso = now.toISOString();
  return { createdAt: iso, updatedAt: iso };
};

export const ME_COLOR = '#2E7D5B';

export function getHousehold(db: Db) {
  return db.select().from(households).where(isNull(households.deletedAt)).limit(1).get();
}

export function getMe(db: Db) {
  return db
    .select()
    .from(members)
    .where(and(eq(members.isMe, true), isNull(members.deletedAt)))
    .limit(1)
    .get();
}

type CreateHouseholdInput = {
  name: string;
  myName: string;
  roomTypes: RoomType[];
  /** Bienvenida en 4 pasos (0.69): habitaciones y tareas ya planificadas; si está, manda. */
  plan?: PlannedRoom[];
  today: ISODate;
  now: Date;
};

/** Crea el hogar, el miembro «yo» y las habitaciones elegidas con sus tareas de plantilla. */
export function createHousehold(db: Db, input: CreateHouseholdInput): string {
  const householdId = newId();
  db.transaction((tx) => {
    tx.insert(households)
      .values({ id: householdId, name: input.name.trim(), ...stamp(input.now) })
      .run();
    tx.insert(members)
      .values({
        id: newId(),
        householdId,
        name: input.myName.trim(),
        color: ME_COLOR,
        isMe: true,
        ...stamp(input.now),
      })
      .run();
    if (input.plan) {
      input.plan.forEach((room, index) => {
        const roomId = insertRoom(tx as unknown as Db, {
          householdId,
          type: room.type,
          name: room.name,
          withTemplate: false,
          sortOrder: index,
          today: input.today,
          now: input.now,
        });
        for (const t of room.tasks) {
          insertTask(tx as unknown as Db, {
            householdId,
            roomId,
            title: t.title,
            frequencyDays: t.frequencyDays,
            intensity: t.intensity,
            today: input.today,
            now: input.now,
          });
        }
      });
      return;
    }
    input.roomTypes.forEach((type, index) => {
      insertRoom(tx as unknown as Db, {
        householdId,
        type,
        name: roomTemplate(type).name,
        withTemplate: true,
        sortOrder: index,
        today: input.today,
        now: input.now,
      });
    });
  });
  assignPending(db, input.today, input.now);
  return householdId;
}

type AddRoomInput = {
  householdId: string;
  type: RoomType;
  name: string;
  withTemplate: boolean;
  sortOrder?: number;
  today: ISODate;
  now: Date;
};

/** Detrás de la última habitación (un número pequeño: el servidor lo guarda como entero). */
function nextRoomOrder(db: Db, householdId: string): number {
  const row = db
    .select({ max: max(rooms.sortOrder) })
    .from(rooms)
    .where(eq(rooms.householdId, householdId))
    .get();
  return (row?.max ?? -1) + 1;
}

function insertRoom(db: Db, input: AddRoomInput): string {
  const roomId = newId();
  db.insert(rooms)
    .values({
      id: roomId,
      householdId: input.householdId,
      name: input.name.trim(),
      type: input.type,
      sortOrder: input.sortOrder ?? nextRoomOrder(db, input.householdId),
      ...stamp(input.now),
    })
    .run();
  if (input.withTemplate) {
    for (const t of roomTemplate(input.type).tasks) {
      insertTask(db, {
        householdId: input.householdId,
        roomId,
        title: t.title,
        frequencyDays: t.frequencyDays,
        intensity: t.intensity,
        today: input.today,
        now: input.now,
      });
    }
  }
  return roomId;
}

export function addRoom(db: Db, input: AddRoomInput): string {
  let id = '';
  db.transaction((tx) => {
    id = insertRoom(tx as unknown as Db, input);
  });
  assignPending(db, input.today, input.now);
  return id;
}

export function renameRoom(db: Db, roomId: string, name: string, now: Date) {
  db.update(rooms)
    .set({ name: name.trim(), updatedAt: now.toISOString() })
    .where(eq(rooms.id, roomId))
    .run();
}

/** Borrado lógico de la habitación y de sus tareas. */
export function deleteRoom(db: Db, roomId: string, now: Date) {
  const iso = now.toISOString();
  // Quién la eliminó (0.92, QB2): sale en «Eliminadas hace poco».
  const by = getMe(db)?.id ?? null;
  db.transaction((tx) => {
    // Las de toda la casa (0.48) no son de esta habitación: pasan a apuntar a otra. Si era la
    // última, se borran con el resto.
    const other = (tx as unknown as Db)
      .select({ id: rooms.id })
      .from(rooms)
      .where(and(isNull(rooms.deletedAt), ne(rooms.id, roomId)))
      .orderBy(rooms.sortOrder)
      .get();
    if (other) {
      tx.update(tasks)
        .set({ roomId: other.id, updatedAt: iso })
        .where(and(eq(tasks.roomId, roomId), eq(tasks.wholeHouse, true), isNull(tasks.deletedAt)))
        .run();
    }
    tx.update(tasks)
      .set({ deletedAt: iso, updatedAt: iso, deletedBy: by })
      .where(and(eq(tasks.roomId, roomId), isNull(tasks.deletedAt)))
      .run();
    tx.update(rooms)
      .set({ deletedAt: iso, updatedAt: iso, deletedBy: by })
      .where(eq(rooms.id, roomId))
      .run();
  });
}

export type TaskInput = {
  householdId: string;
  roomId: string;
  title: string;
  frequencyDays: number;
  intensity: Intensity;
  today: ISODate;
  now: Date;
  /** Tarea puntual (pendientes F3): se hace una vez y desaparece. */
  oneOff?: boolean;
  /** Fecha de una puntual; null = sin fecha (toca cada día hasta hacerla). */
  date?: ISODate | null;
  /** Encadenada: toca `days` días después de hacer `taskId`. */
  after?: { taskId: string; days: number } | null;
  /** Días concretos (HU4.5): patrón de domain/recurrence.ts («w:1,4»); null = cada N días. */
  recurrence?: string | null;
  /** Pasos (HU4.6), en orden. */
  steps?: string[];
  /** Momento del día (0.46); null = cuando sea. */
  dayPart?: DayPart | null;
  /** Toda la casa (0.48): una sola tarea que cuenta en cada habitación. */
  wholeHouse?: boolean;
};

/** Habitaciones de la casa (para las tareas de toda la casa). */
export function roomCount(db: Db): number {
  return db.select({ n: count() }).from(rooms).where(isNull(rooms.deletedAt)).get()?.n ?? 0;
}

/**
 * Minutos que lleva una vez la tarea: los suyos o, si es de toda la casa (0.48), los de una
 * habitación por el número de habitaciones.
 */
export function taskMinutes(
  db: Db,
  task: { estMinutes: number; wholeHouse: boolean | null },
): number {
  return task.wholeHouse === true ? task.estMinutes * Math.max(1, roomCount(db)) : task.estMinutes;
}

function checkDayPart(part: DayPart | null): DayPart | null {
  if (part !== null && !isDayPart(part)) throw new RangeError('Momento del día no válido');
  return part;
}

/** Patrón válido y normalizado, o error. */
function checkRecurrence(text: string): { recurrence: string; frequencyDays: number } {
  const pattern = parseRecurrence(text);
  if (!pattern) throw new RangeError('Elige al menos un día');
  return { recurrence: formatRecurrence(pattern), frequencyDays: approxFrequency(pattern) };
}

/** Comprueba la tarea anterior de una encadenada y devuelve su frecuencia (para la previsión). */
function checkChain(
  db: Db,
  taskId: string | null,
  after: { taskId: string; days: number },
): number {
  if (!validAfterDays(after.days)) throw new RangeError('La espera va de 0 a 60 días');
  const links = db
    .select({ id: tasks.id, afterTaskId: tasks.afterTaskId, frequencyDays: tasks.frequencyDays })
    .from(tasks)
    .where(isNull(tasks.deletedAt))
    .all();
  if (!canChain(links, taskId, after.taskId)) {
    throw new Error('No puede ir detrás de esa tarea');
  }
  return links.find((t) => t.id === after.taskId)!.frequencyDays;
}

function insertTask(db: Db, input: TaskInput): string {
  const id = newId();
  const after = input.oneOff ? null : (input.after ?? null);
  const chainFrequency = after ? checkChain(db, null, after) : null;
  const pattern =
    input.oneOff || after || !input.recurrence ? null : checkRecurrence(input.recurrence);
  db.insert(tasks)
    .values({
      id,
      householdId: input.householdId,
      roomId: input.roomId,
      title: input.title.trim(),
      // Las puntuales guardan 1 para que las versiones anteriores no fallen.
      frequencyDays: input.oneOff
        ? 1
        : (chainFrequency ?? pattern?.frequencyDays ?? input.frequencyDays),
      recurrence: pattern?.recurrence ?? null,
      intensity: input.intensity,
      estMinutes: typicalMinutes(input.title, input.intensity),
      startDate: input.today,
      oneOff: input.oneOff === true,
      pinnedDate: input.oneOff ? (input.date ?? null) : null,
      afterTaskId: after?.taskId ?? null,
      afterDays: after?.days ?? null,
      dayPart: checkDayPart(input.dayPart ?? null),
      wholeHouse: input.wholeHouse === true,
      createdBy: getMe(db)?.id ?? null,
      ...stamp(input.now),
    })
    .run();
  return id;
}

export function createTask(db: Db, input: TaskInput): string {
  if (!input.title.trim()) throw new Error('La tarea necesita un nombre');
  if (!input.oneOff && !input.after && !input.recurrence && input.frequencyDays < 1) {
    throw new RangeError('La frecuencia mínima es 1 día');
  }
  if (input.oneOff && input.date && input.date < input.today) {
    throw new RangeError('La fecha no puede ser anterior a hoy');
  }
  const id = insertTask(db, input);
  if (input.steps?.length) {
    setTaskSteps(
      db,
      id,
      input.steps.map((title) => ({ id: null, title })),
      input.now,
    );
  }
  reassignTask(db, id, input.today, input.now);
  track('tarea.creada');
  return id;
}

/**
 * La misma tarea en varias habitaciones (p. ej. «Barrer» en cocina, salón y baño): una tarea
 * por habitación, cada una con su propio seguimiento y reparto. Devuelve los ids.
 */
export function createTaskInRooms(
  db: Db,
  input: Omit<TaskInput, 'roomId'>,
  roomIds: string[],
): string[] {
  const unique = [...new Set(roomIds)];
  if (unique.length === 0) throw new Error('Elige al menos una habitación');
  // Toda la casa (0.48): una sola tarea, apuntada a la primera habitación.
  if (input.wholeHouse) return [createTask(db, { ...input, roomId: unique[0] })];
  const ids: string[] = [];
  db.transaction((tx) => {
    for (const roomId of unique) ids.push(createTask(tx as unknown as Db, { ...input, roomId }));
  });
  return ids;
}

export type TaskPatch = Partial<
  Pick<
    TaskInput,
    | 'roomId'
    | 'title'
    | 'frequencyDays'
    | 'intensity'
    | 'oneOff'
    | 'date'
    | 'after'
    | 'recurrence'
    | 'dayPart'
    | 'wholeHouse'
  >
>;

/** Longitud máxima de la nota de una tarea (0.63). */
export const MAX_NOTE = 300;

/** Pone o quita (texto vacío o null) la nota de una tarea. */
export function setTaskNote(db: Db, taskId: string, note: string | null, now: Date) {
  const clean = note?.trim() ? note.trim().slice(0, MAX_NOTE) : null;
  db.update(tasks)
    .set({ note: clean, updatedAt: now.toISOString() })
    .where(eq(tasks.id, taskId))
    .run();
}

/** Temporada (0.94, QC1): meses en que toca; null o los 12 = todo el año. */
export function setTaskSeason(db: Db, taskId: string, months: number[] | null, now: Date) {
  db.update(tasks)
    .set({ season: formatSeason(months), updatedAt: now.toISOString() })
    .where(eq(tasks.id, taskId))
    .run();
}

/**
 * Pausar o reactivar (0.94, QC1). Al reactivarla toca desde hoy, sin arrastrar como vencido el
 * tiempo que estuvo en pausa.
 */
export function setTaskPaused(db: Db, taskId: string, paused: boolean, today: ISODate, now: Date) {
  const iso = now.toISOString();
  db.update(tasks)
    .set(
      paused
        ? { pausedAt: iso, updatedAt: iso }
        : { pausedAt: null, postponedUntil: today, updatedAt: iso },
    )
    .where(eq(tasks.id, taskId))
    .run();
}

/**
 * Tipo de tarea (0.84, RA5): uno de los tipos o null para que lo decida el título.
 */
export function setTaskCategory(db: Db, taskId: string, category: TaskCategory | null, now: Date) {
  db.update(tasks)
    .set({ category, updatedAt: now.toISOString() })
    .where(eq(tasks.id, taskId))
    .run();
}

/**
 * Las preferencias («me gusta», «prefiero evitar») van por el nombre de la tarea: al
 * renombrarla, pasan al nombre nuevo (0.85). Si otra tarea sigue con el nombre viejo, lo
 * conserva también.
 */
function carryPreferences(db: Db, taskId: string, from: string, to: string, now: Date) {
  if (from === to) return;
  const othersKeepOld = db
    .select({ id: tasks.id })
    .from(tasks)
    .where(and(eq(tasks.title, from), isNull(tasks.deletedAt)))
    .all()
    .some((t) => t.id !== taskId);
  for (const p of db.select().from(profiles).where(isNull(profiles.deletedAt)).all()) {
    const prefs = parsePreferences(p.preferences);
    const pref = prefs[from];
    if (!pref || prefs[to]) continue;
    const next = { ...prefs, [to]: pref };
    if (!othersKeepOld) delete next[from];
    db.update(profiles)
      .set({ preferences: JSON.stringify(next), updatedAt: now.toISOString() })
      .where(eq(profiles.id, p.id))
      .run();
  }
}

export function updateTask(db: Db, taskId: string, patch: TaskPatch, now: Date) {
  const values: Record<string, unknown> = { updatedAt: now.toISOString() };
  if (patch.title !== undefined) {
    if (!patch.title.trim()) throw new Error('La tarea necesita un nombre');
    values.title = patch.title.trim();
    const before = db.select({ title: tasks.title }).from(tasks).where(eq(tasks.id, taskId)).get();
    if (before) carryPreferences(db, taskId, before.title, patch.title.trim(), now);
  }
  if (patch.roomId !== undefined) values.roomId = patch.roomId;
  if (patch.frequencyDays !== undefined) {
    if (patch.frequencyDays < 1) throw new RangeError('La frecuencia mínima es 1 día');
    values.frequencyDays = patch.frequencyDays;
  }
  if (patch.intensity !== undefined) values.intensity = patch.intensity;
  if (patch.dayPart !== undefined) values.dayPart = checkDayPart(patch.dayPart);
  if (patch.wholeHouse !== undefined) values.wholeHouse = patch.wholeHouse;
  if (patch.oneOff !== undefined) {
    values.oneOff = patch.oneOff;
    if (patch.oneOff) {
      values.frequencyDays = 1;
      values.afterTaskId = null;
      values.afterDays = null;
      values.recurrence = null;
    }
  }
  // Encadenarla (o soltarla, con null). Una encadenada repite al ritmo de la anterior.
  if (patch.after !== undefined && !patch.oneOff) {
    if (patch.after) {
      values.frequencyDays = checkChain(db, taskId, patch.after);
      values.afterTaskId = patch.after.taskId;
      values.afterDays = patch.after.days;
      values.postponedUntil = null;
      values.recurrence = null;
    } else {
      values.afterTaskId = null;
      values.afterDays = null;
    }
  }
  // La fecha de una puntual es su planificación; cambiarla quita el aplazamiento.
  if (patch.date !== undefined) {
    values.pinnedDate = patch.date;
    values.postponedUntil = null;
    if (patch.date === null) values.pinnedMinutes = null;
  }
  // Días concretos (o volver a «cada N días», con null). Cambiarlos quita el aplazamiento.
  if (patch.recurrence !== undefined && !patch.oneOff && !patch.after) {
    if (patch.recurrence) {
      const pattern = checkRecurrence(patch.recurrence);
      values.recurrence = pattern.recurrence;
      values.frequencyDays = pattern.frequencyDays;
      values.postponedUntil = null;
    } else {
      values.recurrence = null;
    }
  }
  // Encadenadas y de días concretos no usan la frecuencia del formulario: la suya sale de la
  // tarea anterior o del patrón (aunque no cambien).
  const current = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
  const oneOff = (values.oneOff as boolean | undefined) ?? current?.oneOff === true;
  const afterId =
    'afterTaskId' in values
      ? (values.afterTaskId as string | null)
      : (current?.afterTaskId ?? null);
  const recurrence =
    'recurrence' in values ? (values.recurrence as string | null) : (current?.recurrence ?? null);
  if (!oneOff && afterId && !('afterTaskId' in values)) {
    const previous = db.select().from(tasks).where(eq(tasks.id, afterId)).get();
    if (previous && !previous.deletedAt) values.frequencyDays = previous.frequencyDays;
  } else if (!oneOff && !afterId && recurrence && !('recurrence' in values)) {
    values.frequencyDays = checkRecurrence(recurrence).frequencyDays;
  }
  db.update(tasks).set(values).where(eq(tasks.id, taskId)).run();
  if (patch.intensity !== undefined || patch.title !== undefined) refreshEstimate(db, taskId);
}

/**
 * Recalcula la duración estimada con las mediciones (temporizador o tiempo a mano).
 * Las tareas hechas en conjunto no cuentan: van al apartado «Ambos» (fase 3).
 */
export function refreshEstimate(db: Db, taskId: string) {
  const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
  if (!task) return;
  // Puesta a mano (0.93, DE1 B): vale hasta que se cronometre después de ponerla.
  if (task.estManualAt) {
    if (!timedSince(db, taskId, task.estManualAt)) return;
    db.update(tasks)
      .set({ estManualAt: null, updatedAt: new Date().toISOString() })
      .where(eq(tasks.id, taskId))
      .run();
  }
  // Toda la casa (0.48): lo cronometrado es la casa entera; se aprende por habitación.
  const rooms = task.wholeHouse === true ? Math.max(1, roomCount(db)) : 1;
  const measured = measuredMinutes(db, taskId).map((m) => Math.round(m / rooms));
  const est = estimateMinutes(measured, typicalMinutes(task.title, task.intensity as Intensity));
  if (est !== task.estMinutes) {
    db.update(tasks).set({ estMinutes: est }).where(eq(tasks.id, taskId)).run();
  }
}

/** ¿Se ha cronometrado (sola) la tarea en un registro creado después de `since`? */
function timedSince(db: Db, taskId: string, since: string): boolean {
  return !!db
    .select({ id: completions.id })
    .from(completions)
    .where(
      and(
        eq(completions.taskId, taskId),
        eq(completions.timed, true),
        eq(completions.isJoint, false),
        isNull(completions.deletedAt),
        gt(completions.createdAt, since),
      ),
    )
    .get();
}

/**
 * Cambia la duración estimada a mano (0.93, DE1–DE3). `totalMinutes` es la de la tarea entera:
 * en las de toda la casa se reparte entre las habitaciones. Vale para todo el hogar hasta que se
 * cronometre; `null` vuelve a calcularla sola.
 */
/** Priorizar o quitar la prioridad en Hoy (0.101, lienzo 38). La ve todo el hogar. */
export function setTaskPriority(db: Db, taskId: string, on: boolean, now: Date) {
  const iso = now.toISOString();
  db.update(tasks)
    .set({ prioritizedAt: on ? iso : null, updatedAt: iso })
    .where(eq(tasks.id, taskId))
    .run();
}

export function setTaskMinutes(db: Db, taskId: string, totalMinutes: number | null, now: Date) {
  const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
  if (!task || task.deletedAt) return;
  const iso = now.toISOString();
  if (totalMinutes === null) {
    db.update(tasks).set({ estManualAt: null, updatedAt: iso }).where(eq(tasks.id, taskId)).run();
    refreshEstimate(db, taskId);
    return;
  }
  if (!(totalMinutes >= 1 && totalMinutes <= 24 * 60)) {
    throw new RangeError('Los minutos deben estar entre 1 y 1440');
  }
  const rooms = task.wholeHouse === true ? Math.max(1, roomCount(db)) : 1;
  const est = Math.max(1, Math.round(totalMinutes / rooms));
  db.update(tasks)
    .set({ estMinutes: est, estManualAt: iso, updatedAt: iso })
    .where(eq(tasks.id, taskId))
    .run();
}

/** Minutos medidos con cronómetro (individuales), del más reciente al más antiguo. */
export function measuredMinutes(db: Db, taskId: string): number[] {
  return db
    .select({ minutes: completions.minutes })
    .from(completions)
    .where(
      and(
        eq(completions.taskId, taskId),
        eq(completions.timed, true),
        eq(completions.isJoint, false),
        isNull(completions.deletedAt),
      ),
    )
    .orderBy(desc(completions.completedAt))
    .limit(50)
    .all()
    .map((r) => r.minutes);
}

/**
 * Elimina una tarea. Devuelve las que iban detrás de ella (quedan sueltas), para que «Deshacer»
 * (0.92, QB2) las vuelva a encadenar.
 */
export function deleteTask(
  db: Db,
  taskId: string,
  now: Date,
): { chained: { id: string; afterDays: number | null }[] } {
  const iso = now.toISOString();
  const by = getMe(db)?.id ?? null;
  const chained = db
    .select({ id: tasks.id, afterDays: tasks.afterDays })
    .from(tasks)
    .where(and(eq(tasks.afterTaskId, taskId), isNull(tasks.deletedAt)))
    .all();
  db.transaction((tx) => {
    tx.update(tasks)
      .set({ deletedAt: iso, updatedAt: iso, deletedBy: by })
      .where(eq(tasks.id, taskId))
      .run();
    // Las que iban detrás quedan sueltas: siguen solas, con la frecuencia que tenían.
    tx.update(tasks)
      .set({ afterTaskId: null, afterDays: null, updatedAt: iso })
      .where(and(eq(tasks.afterTaskId, taskId), isNull(tasks.deletedAt)))
      .run();
    removeSteps(tx as unknown as Db, taskId, now);
  });
  closeRequestsForTask(db, taskId, now);
  return { chained };
}

/** Restaura (o quita, con null) el aplazamiento de una tarea. Lo usa «Deshacer». */
export function setPostponedUntil(db: Db, taskId: string, until: ISODate | null, now: Date) {
  db.update(tasks)
    .set({ postponedUntil: until, updatedAt: now.toISOString() })
    .where(eq(tasks.id, taskId))
    .run();
}

export function postponeTask(db: Db, taskId: string, until: ISODate, now: Date) {
  db.update(tasks)
    .set({
      postponedUntil: until,
      pinnedDate: null,
      pinnedMinutes: null,
      updatedAt: now.toISOString(),
    })
    .where(eq(tasks.id, taskId))
    .run();
  track('tarea.aplazada');
}

type CompleteInput = {
  taskId: string;
  memberId: string;
  today: ISODate;
  now: Date;
  /** Minutos reales (temporizador o a mano). Sin ellos se guarda la duración estimada. */
  minutes?: number;
  /** «La hicimos juntos»: cuenta entera para todas las personas del hogar. */
  together?: boolean;
  /** Tarea de compra: lo que costó (céntimos) y quién lo pagó (HU6.8). */
  cost?: { cents: number; paidBy: string; paidSplit?: string | null } | null;
};

/** Marca la tarea como hecha hoy. Devuelve el id del registro, para poder deshacer. */
export function completeTask(db: Db, input: CompleteInput): string {
  const task = db.select().from(tasks).where(eq(tasks.id, input.taskId)).get();
  if (!task || task.deletedAt) throw new Error('La tarea no existe');
  if (input.minutes !== undefined && !(input.minutes >= 1 && input.minutes <= 24 * 60)) {
    throw new RangeError('Los minutos deben estar entre 1 y 1440');
  }
  if (input.cost && !validCost(input.cost.cents)) {
    throw new RangeError('El importe debe estar entre 0,01 y 10.000 €');
  }
  if (input.cost) checkSplit(input.cost.cents, input.cost.paidBy, input.cost.paidSplit);
  const id = newId();
  const iso = input.now.toISOString();
  const joint = task.mode === 'joint' || input.together === true;
  const memberIds = joint
    ? [...new Set([input.memberId, ...jointParticipants(db, input.today)])]
    : [input.memberId];
  db.transaction((tx) => {
    tx.insert(completions)
      .values({
        id,
        householdId: task.householdId,
        taskId: task.id,
        doneOn: input.today,
        completedAt: iso,
        minutes: input.minutes ?? taskMinutes(db, task),
        timed: input.minutes !== undefined,
        isJoint: joint,
        prevPostponedUntil: task.postponedUntil,
        prevPinnedDate: task.pinnedDate,
        prevPinnedMinutes: task.pinnedMinutes,
        prevAssignedMemberId: task.assignedMemberId,
        costCents: input.cost?.cents ?? null,
        paidBy: input.cost?.paidBy ?? null,
        paidSplit: input.cost?.paidSplit ?? null,
        ...stamp(input.now),
      })
      .run();
    for (const memberId of memberIds) {
      tx.insert(completionMembers).values({ completionId: id, memberId }).run();
    }
    tx.update(tasks)
      .set({ postponedUntil: null, pinnedDate: null, pinnedMinutes: null, updatedAt: iso })
      .where(eq(tasks.id, task.id))
      .run();
  });
  if (input.minutes !== undefined) refreshEstimate(db, task.id);
  // La próxima vez empieza con los pasos sin marcar (HU4.6).
  clearSteps(db, task.id, input.now);
  // Hecha: una petición que esperaba respuesta ya no hace falta.
  closeRequestsForTask(db, task.id, input.now);
  // La próxima vez le toca a quien corresponda por carga (espec. M6).
  reassignTask(db, task.id, input.today, input.now);
  track('tarea.hecha');
  return id;
}

const validCost = (cents: number) =>
  Number.isInteger(cents) && cents > 0 && cents <= MAX_COST_CENTS;

/** Apunta o corrige lo que costó una compra ya hecha (null lo quita). */
export function setPurchaseCost(
  db: Db,
  completionId: string,
  cost: { cents: number; paidBy: string; paidSplit?: string | null } | null,
  now: Date,
) {
  if (cost && !validCost(cost.cents)) {
    throw new RangeError('El importe debe estar entre 0,01 y 10.000 €');
  }
  if (cost) checkSplit(cost.cents, cost.paidBy, cost.paidSplit);
  db.update(completions)
    .set({
      costCents: cost?.cents ?? null,
      paidBy: cost?.paidBy ?? null,
      paidSplit: cost?.paidSplit ?? null,
      updatedAt: now.toISOString(),
    })
    .where(eq(completions.id, completionId))
    .run();
}

/** Deshace un «hecha»: borra el registro y devuelve a la tarea su aplazamiento o fecha fijada. */
export function undoCompletion(db: Db, completionId: string, now: Date) {
  const c = db.select().from(completions).where(eq(completions.id, completionId)).get();
  if (!c || c.deletedAt) return;
  const iso = now.toISOString();
  db.transaction((tx) => {
    tx.update(completions)
      .set({ deletedAt: iso, updatedAt: iso })
      .where(eq(completions.id, c.id))
      .run();
    tx.update(tasks)
      .set({
        postponedUntil: c.prevPostponedUntil,
        pinnedDate: c.prevPinnedDate,
        pinnedMinutes: c.prevPinnedMinutes,
        assignedMemberId: c.prevAssignedMemberId,
        updatedAt: iso,
      })
      .where(eq(tasks.id, c.taskId))
      .run();
  });
  if (c.timed) refreshEstimate(db, c.taskId);
}
