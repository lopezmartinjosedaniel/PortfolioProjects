import { and, desc, eq, gte, isNull, lte } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import {
  CHAT_SEEN_KEY,
  CHAT_TAB_KEY,
  parseChatDays,
  unreadMessages,
  type ChatDays,
} from '@/domain/chat';

import { messagesQuery } from './messages';
import { useMemo, useSyncExternalStore } from 'react';

import type { ISODate } from '@/domain/dates';
import { parseGroupLink, type GroupLink } from '@/domain/groupChat';
import { memberColor } from '@/domain/memberColors';
import { asSkipRecords, skipsBetweenQuery } from './skips';
import { recentlyDeleted } from './trash';
import { parseThanks } from '@/domain/thanks';
import { MASCOT_KEY } from '@/domain/mascot';

import { db } from './client';
import {
  doneDaysQuery,
  doneOnQuery,
  historyQuery,
  lastDoneQuery,
  lastSkipQuery,
  remindersQuery,
  roomsQuery,
  routinesQuery,
  routineTasksQuery,
  tasksQuery,
} from './queries';
import { expenseShares, monthExpenses, monthPurchases, purchasesWithoutCost } from './expenses';
import { getActiveTimer } from './habitsRepo';
import { stepProgressByTask, taskStepsOf } from './steps';
import { absencesQuery } from './personalRepo';
import { loadJointAccounts } from './jointAccounts';
import { requestsQuery } from './requests';
import { parseAdminIds } from './admin';
import {
  appliances,
  jointAccounts,
  messages,
  completions,
  extraWork,
  expenses,
  planOverrides,
  householdSettings,
  households,
  localSettings,
  members,
  profiles,
  rooms,
  taskRequests,
  taskSteps,
  tasks,
} from './schema';
import { subscribeTimer, timerVersion } from './timerStore';
import {
  buildRoomViews,
  buildRoutineViews,
  buildTaskViews,
  groupHistory,
  type TaskView,
} from './views';

// useLiveQuery solo acepta el tipo de consulta de expo-sqlite; nuestras consultas son equivalentes.
type Live = Parameters<typeof useLiveQuery>[0];
const live = <T>(query: T) => query as unknown as Live & T;

export function useHousehold() {
  const { data, updatedAt } = useLiveQuery(
    live(db.select().from(households).where(isNull(households.deletedAt)).limit(1)),
  );
  const rows = data as unknown as (typeof households.$inferSelect)[];
  return { household: rows?.[0] ?? null, loaded: updatedAt !== undefined };
}

export function useMe() {
  const { data } = useLiveQuery(live(db.select().from(members).where(isNull(members.deletedAt))));
  const rows = data as unknown as (typeof members.$inferSelect)[];
  return rows?.find((m) => m.isMe) ?? null;
}

/** Personas activas del hogar, por orden de entrada. */
export function useMembers() {
  const { data } = useLiveQuery(
    live(
      db
        .select()
        .from(members)
        .where(isNull(members.deletedAt))
        .orderBy(members.createdAt, members.id),
    ),
  );
  const rows = (data ?? []) as unknown as (typeof members.$inferSelect)[];
  // Los colores antiguos poco legibles se pintan con su versión nueva (0.42).
  return rows.some((m) => memberColor(m.color) !== m.color)
    ? rows.map((m) => ({ ...m, color: memberColor(m.color) }))
    : rows;
}

export function useRooms() {
  const { data } = useLiveQuery(live(roomsQuery(db)));
  return (data ?? []) as unknown as ReturnType<ReturnType<typeof roomsQuery>['all']>;
}

/** Cuentas conjuntas del hogar (0.102, lienzo 40), por nombre. */
export function useJointAccounts() {
  const { data } = useLiveQuery(
    live(db.select({ id: jointAccounts.id, at: jointAccounts.updatedAt }).from(jointAccounts)),
  );
  return useMemo(() => {
    void data;
    return loadJointAccounts(db);
  }, [data]);
}

/** Aparatos de la casa (0.98, MA). */
export function useAppliances() {
  const { data } = useLiveQuery(
    live(db.select().from(appliances).where(isNull(appliances.deletedAt)).orderBy(appliances.name)),
  );
  return (data ?? []) as unknown as (typeof appliances.$inferSelect)[];
}

/** Tareas quitadas de hoy entre dos días, con su motivo (Estadísticas, 0.44). */
export function useSkips(from: ISODate, to: ISODate) {
  const { data } = useLiveQuery(live(skipsBetweenQuery(db, from, to)), [from, to]);
  return useMemo(() => asSkipRecords((data ?? []) as Parameters<typeof asSkipRecords>[0]), [data]);
}

/** Todas las tareas con su estado calculado para `today`, y las habitaciones. */
export function useTaskViews(today: ISODate) {
  const rooms = useRooms();
  const { data: taskRows } = useLiveQuery(live(tasksQuery(db)));
  const { data: lastDone } = useLiveQuery(live(lastDoneQuery(db)));
  const { data: skips } = useLiveQuery(live(lastSkipQuery(db)));
  const { data: doneToday } = useLiveQuery(live(doneOnQuery(db, today)), [today]);
  const absenceRows = useAbsences();

  return useMemo(() => {
    const views = buildTaskViews({
      tasks: (taskRows ?? []) as unknown as ReturnType<ReturnType<typeof tasksQuery>['all']>,
      rooms,
      lastDone: (lastDone ?? []) as unknown as ReturnType<ReturnType<typeof lastDoneQuery>['all']>,
      doneToday: (doneToday ?? []) as unknown as ReturnType<ReturnType<typeof doneOnQuery>['all']>,
      skips: (skips ?? []) as unknown as ReturnType<ReturnType<typeof lastSkipQuery>['all']>,
      today,
      absences: absenceRows,
    });
    return { views, rooms, roomViews: buildRoomViews(rooms, views) };
  }, [taskRows, rooms, lastDone, skips, doneToday, today, absenceRows]);
}

type Rows<Q extends (...args: never[]) => { all: () => unknown }> = ReturnType<
  ReturnType<Q>['all']
>;

export function useReminders() {
  const { data } = useLiveQuery(live(remindersQuery(db)));
  return (data ?? []) as unknown as Rows<typeof remindersQuery>;
}

/** Rutinas con sus tareas y su estado para `today`. */
export function useRoutineViews(today: ISODate, views: TaskView[]) {
  const { data: routineRows } = useLiveQuery(live(routinesQuery(db)));
  const { data: links } = useLiveQuery(live(routineTasksQuery(db)));
  return useMemo(
    () =>
      buildRoutineViews(
        (routineRows ?? []) as unknown as Rows<typeof routinesQuery>,
        (links ?? []) as unknown as Rows<typeof routineTasksQuery>,
        views,
        today,
      ),
    [routineRows, links, views, today],
  );
}

/** Temporizador en marcha (o null). Se actualiza en todas las pantallas a la vez. */
export function useActiveTimer() {
  const version = useSyncExternalStore(subscribeTimer, timerVersion);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` cambia con cada escritura
  return useMemo(() => getActiveTimer(db), [version]);
}

/** Lo hecho entre dos días (incluidos), con quién lo hizo. */
export function useHistory(from: ISODate, to: ISODate) {
  const { data } = useLiveQuery(live(historyQuery(db, from, to)), [from, to]);
  return useMemo(
    () =>
      groupHistory((data ?? []) as unknown as ReturnType<ReturnType<typeof historyQuery>['all']>),
    [data],
  );
}

/** Días en que se hizo algo, de todo el historial (solo la fecha: pesa poco). */
export function useDoneDays(): Set<ISODate> {
  const { data } = useLiveQuery(live(doneDaysQuery(db)));
  return useMemo(
    () => new Set(((data ?? []) as unknown as { doneOn: ISODate }[]).map((r) => r.doneOn)),
    [data],
  );
}

/** Vacaciones y ausencias (sin las borradas), por fecha de inicio. */
export function useAbsences() {
  const { data } = useLiveQuery(live(absencesQuery(db)));
  return (data ?? []) as unknown as ReturnType<ReturnType<typeof absencesQuery>['all']>;
}

/** Perfil (formulario inicial) de una persona, o null si no lo ha rellenado. */
export function useProfileRow(memberId: string | null) {
  const { data } = useLiveQuery(
    live(
      db
        .select()
        .from(profiles)
        .where(eq(profiles.id, memberId ?? '')),
    ),
    [memberId],
  );
  const rows = data as unknown as (typeof profiles.$inferSelect)[];
  return rows?.[0] ?? null;
}

/** Exigencia del hogar. */
export function useStrictness() {
  const { data } = useLiveQuery(live(db.select().from(householdSettings)));
  const rows = data as unknown as (typeof householdSettings.$inferSelect)[];
  return (rows?.[0]?.strictness ?? 'normal') as 'relaxed' | 'normal' | 'demanding';
}

/** Grupo de mensajería del hogar (0.79), o null si no hay uno conectado. */
export function useGroupLink(): GroupLink | null {
  const { data } = useLiveQuery(live(db.select().from(householdSettings)));
  const rows = data as unknown as (typeof householdSettings.$inferSelect)[];
  return parseGroupLink(rows?.[0]?.groupLink);
}

/** Admins elegidos por quien creó el hogar (sin contar a esa persona). */
export function useChosenAdmins(): string[] {
  const { data } = useLiveQuery(live(db.select().from(householdSettings)));
  const rows = data as unknown as (typeof householdSettings.$inferSelect)[];
  return parseAdminIds(rows?.[0]?.adminMemberIds);
}

/** Lo que no se ve (0.99, QE1) entre dos días, en vivo. */
export function useExtraWork(from: ISODate, to: ISODate) {
  const { data } = useLiveQuery(
    live(
      db
        .select()
        .from(extraWork)
        .where(
          and(isNull(extraWork.deletedAt), gte(extraWork.doneOn, from), lte(extraWork.doneOn, to)),
        )
        .orderBy(desc(extraWork.doneOn), desc(extraWork.createdAt)),
    ),
    [from, to],
  );
  return (data ?? []) as unknown as (typeof extraWork.$inferSelect)[];
}

/** Orden lógico de las tareas (0.105, DL2 y DL4): lo guardado en task_order, en vivo. */
export function useTaskOrderRaw(): string | null {
  const { data } = useLiveQuery(live(db.select().from(householdSettings)));
  const rows = data as unknown as (typeof householdSettings.$inferSelect)[];
  return rows?.[0]?.taskOrder ?? null;
}

/** Cómo repartimos (0.99, QE3): lo guardado en household_settings.load_shares, en vivo. */
export function useLoadSharesRaw(): string | null {
  const { data } = useLiveQuery(live(db.select().from(householdSettings)));
  const rows = data as unknown as (typeof householdSettings.$inferSelect)[];
  return rows?.[0]?.loadShares ?? null;
}

/** Cambios a mano del reparto de la semana, en vivo (para redibujar al cambiarlos). */
export function usePlanOverrides() {
  const { data } = useLiveQuery(live(db.select().from(planOverrides)));
  return data;
}

/** Peticiones (todas, las más nuevas primero). */
export function useRequests() {
  const { data } = useLiveQuery(live(requestsQuery(db)));
  return (data ?? []) as unknown as ReturnType<ReturnType<typeof requestsQuery>['all']>;
}

/** Un ajuste solo de este móvil, en vivo. */
export function useLocalSetting(key: string) {
  const { data } = useLiveQuery(
    live(db.select().from(localSettings).where(eq(localSettings.key, key))),
    [key],
  );
  const rows = data as unknown as (typeof localSettings.$inferSelect)[];
  return rows?.[0]?.value ?? null;
}

/** Gastos del mes (compras, a mano y pagos), el reparto y las compras de la semana sin coste. */
export function usePurchases(month: string, today: ISODate) {
  // La consulta en vivo solo sirve para volver a leer cuando cambian los registros.
  const { data } = useLiveQuery(
    live(db.select({ id: completions.id, at: completions.updatedAt }).from(completions)),
  );
  const { data: spent } = useLiveQuery(
    live(db.select({ id: expenses.id, at: expenses.updatedAt }).from(expenses)),
  );
  const { data: settings } = useLiveQuery(live(db.select().from(householdSettings)));
  void data;
  void spent;
  void settings;
  return {
    purchases: monthPurchases(db, month),
    expenses: monthExpenses(db, month),
    shares: expenseShares(db),
    missing: purchasesWithoutCost(db, today),
  };
}

/** Pasos de una tarea (HU4.6), en orden; se vuelven a leer al cambiar cualquiera. */
export function useTaskSteps(taskId: string) {
  const { data } = useLiveQuery(
    live(db.select({ id: taskSteps.id, at: taskSteps.updatedAt }).from(taskSteps)),
  );
  return useMemo(() => {
    void data;
    return taskStepsOf(db, taskId);
  }, [data, taskId]);
}

/** Progreso de los pasos de cada tarea que los tiene. */
export function useStepProgress() {
  const { data } = useLiveQuery(
    live(db.select({ id: taskSteps.id, at: taskSteps.updatedAt }).from(taskSteps)),
  );
  return useMemo(() => {
    void data;
    return stepProgressByTask(db);
  }, [data]);
}

/** Títulos de los pasos de cada tarea, en orden (para la búsqueda, 0.40). */
export function useStepTitles(): Map<string, string[]> {
  const { data } = useLiveQuery(
    live(
      db
        .select({ taskId: taskSteps.taskId, title: taskSteps.title, position: taskSteps.position })
        .from(taskSteps)
        .where(isNull(taskSteps.deletedAt))
        .orderBy(taskSteps.taskId, taskSteps.position),
    ),
  );
  return useMemo(() => {
    const out = new Map<string, string[]>();
    for (const s of (data ?? []) as { taskId: string; title: string }[]) {
      const list = out.get(s.taskId) ?? [];
      list.push(s.title);
      out.set(s.taskId, list);
    }
    return out;
  }, [data]);
}

/** Ajuste de este móvil para ocultar a Hogarín, la mascota (0.29). */
export { MASCOT_KEY };

/** Si se muestra la mascota (por defecto, sí). */
export function useMascotOn() {
  return useLocalSetting(MASCOT_KEY) !== 'off';
}

/**
 * «Organiza» (0.68): tareas creadas (desde 0.68 se guarda quién) y peticiones enviadas, con su
 * fecha, para el reparto de Estadísticas.
 */
export function useOrganizeEvents() {
  const { data: created } = useLiveQuery(
    live(db.select({ memberId: tasks.createdBy, at: tasks.createdAt }).from(tasks)),
  );
  const { data: asked } = useLiveQuery(
    live(
      db
        .select({ memberId: taskRequests.fromMemberId, at: taskRequests.createdAt })
        .from(taskRequests)
        .where(isNull(taskRequests.deletedAt)),
    ),
  );
  return useMemo(
    () =>
      [
        ...((created ?? []) as { memberId: string | null; at: string }[]),
        ...((asked ?? []) as { memberId: string | null; at: string }[]),
      ].map((e) => ({
        memberId: e.memberId,
        on: e.at.slice(0, 10),
      })),
    [created, asked],
  );
}

/** «Eliminadas hace poco» (0.92, QB2): se recalcula cuando cambian tareas o habitaciones. */
export function useRecentlyDeleted(now: Date) {
  const { data: t } = useLiveQuery(live(db.select({ d: tasks.deletedAt }).from(tasks)));
  const { data: r } = useLiveQuery(live(db.select({ d: rooms.deletedAt }).from(rooms)));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => recentlyDeleted(db, now), [t, r]);
}

/** Las gracias de los registros de un día (0.92, QB4), por id de registro. */
export function useDayThanks(day: ISODate) {
  const { data } = useLiveQuery(
    live(
      db
        .select({ id: completions.id, thanks: completions.thanks })
        .from(completions)
        .where(and(eq(completions.doneOn, day), isNull(completions.deletedAt))),
    ),
  );
  const rows = (data ?? []) as unknown as { id: string; thanks: string | null }[];
  return useMemo(() => new Map(rows.map((r) => [r.id, parseThanks(r.thanks)])), [rows]);
}

/** Mensajes del hogar (0.104): plazo de borrado, o null si están apagados. */
export function useChatDays(): ChatDays | null {
  const { data } = useLiveQuery(live(db.select().from(householdSettings)));
  const rows = data as unknown as (typeof householdSettings.$inferSelect)[];
  return parseChatDays(rows?.[0]?.chatDays);
}

/** El hilo del hogar, del más antiguo al más reciente. */
export function useMessages() {
  const { data } = useLiveQuery(live(messagesQuery(db)));
  return (data ?? []) as unknown as (typeof messages.$inferSelect)[];
}

/**
 * Estado de los mensajes en este móvil: si se ven (encendidos y sin ocultar en este móvil) y
 * cuántos hay sin leer.
 */
export function useChat() {
  const days = useChatDays();
  const me = useMe();
  const list = useMessages();
  const seenAt = useLocalSetting(CHAT_SEEN_KEY);
  const tabHidden = useLocalSetting(CHAT_TAB_KEY) === 'hidden';
  const on = days !== null;
  const visible = on && !tabHidden;
  const unread = visible && me ? unreadMessages(list, me.id, seenAt).length : 0;
  return { on, visible, days, unread, list };
}

/** Todas las personas, también las que salieron (para los nombres del hilo). */
export function useAllMembers() {
  const { data } = useLiveQuery(live(db.select().from(members)));
  return (data ?? []) as unknown as (typeof members.$inferSelect)[];
}
