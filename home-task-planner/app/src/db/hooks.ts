import { isNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

import type { ISODate } from '@/domain/dates';

import { db } from './client';
import { doneOnQuery, lastDoneQuery, roomsQuery, tasksQuery } from './queries';
import { households, members } from './schema';
import { buildRoomViews, buildTaskViews } from './views';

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

export function useRooms() {
  const { data } = useLiveQuery(live(roomsQuery(db)));
  return (data ?? []) as unknown as ReturnType<ReturnType<typeof roomsQuery>['all']>;
}

/** Todas las tareas con su estado calculado para `today`, y las habitaciones. */
export function useTaskViews(today: ISODate) {
  const rooms = useRooms();
  const { data: taskRows } = useLiveQuery(live(tasksQuery(db)));
  const { data: lastDone } = useLiveQuery(live(lastDoneQuery(db)));
  const { data: doneToday } = useLiveQuery(live(doneOnQuery(db, today)), [today]);

  return useMemo(() => {
    const views = buildTaskViews({
      tasks: (taskRows ?? []) as unknown as ReturnType<ReturnType<typeof tasksQuery>['all']>,
      rooms,
      lastDone: (lastDone ?? []) as unknown as ReturnType<ReturnType<typeof lastDoneQuery>['all']>,
      doneToday: (doneToday ?? []) as unknown as ReturnType<ReturnType<typeof doneOnQuery>['all']>,
      today,
    });
    return { views, rooms, roomViews: buildRoomViews(rooms, views) };
  }, [taskRows, rooms, lastDone, doneToday, today]);
}
