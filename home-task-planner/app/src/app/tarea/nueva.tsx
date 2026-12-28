import { router, useLocalSearchParams } from 'expo-router';

import { db } from '@/db/client';
import { useHousehold, useRooms, useTaskViews } from '@/db/hooks';
import { createTaskInRooms, setTaskSeason } from '@/db/repo';
import { chainOptionsFor } from '@/domain/chains';
import { duplicateLookup } from '@/domain/duplicates';
import { toISODate } from '@/domain/dates';
import { useToday } from '@/lib/useToday';
import { TaskForm } from '@/ui/TaskForm';

/**
 * Nueva tarea. Se pueden elegir varias habitaciones (también desde Habitaciones › Seleccionar,
 * que llega con ?rooms=id1,id2): se crea una tarea en cada una.
 */
export default function NuevaTarea() {
  const params = useLocalSearchParams<{
    roomId?: string;
    rooms?: string;
    // Desde «Añadir tarea…» (HU4.7): lo que se entendió de la frase.
    title?: string;
    freq?: string;
    recurrence?: string;
    oneOff?: string;
    date?: string;
  }>();
  const { roomId, rooms: roomsParam } = params;
  const freq = Number(params.freq);
  const { household } = useHousehold();
  const rooms = useRooms();
  const { views } = useTaskViews(useToday());
  if (!household || rooms.length === 0) return null;
  const known = new Set(rooms.map((r) => r.id));
  const preselected = (
    roomsParam ? roomsParam.split(',') : roomId ? [roomId] : [rooms[0].id]
  ).filter((id) => known.has(id));

  return (
    <TaskForm
      multiRoom
      initial={{
        title: params.title ?? '',
        roomId: preselected[0] ?? '',
        roomIds: preselected,
        frequencyDays: Number.isInteger(freq) && freq >= 1 && freq <= 365 ? freq : 7,
        intensity: 2,
        oneOff: params.oneOff === '1',
        date: params.oneOff === '1' && params.date ? params.date : null,
        afterTaskId: null,
        afterDays: 1,
        recurrence: params.recurrence ?? null,
        dayPart: null,
        steps: [],
        season: null,
      }}
      rooms={rooms}
      chainOptions={chainOptionsFor(views, null)}
      duplicateOf={duplicateLookup(views)}
      onOpenTask={(id) => router.push({ pathname: '/tarea/[id]', params: { id } })}
      submitLabel="Guardar tarea"
      onSubmit={({ roomIds, afterTaskId, afterDays, steps, season, ...v }) => {
        const now = new Date();
        const after = afterTaskId ? { taskId: afterTaskId, days: afterDays } : null;
        const ids = createTaskInRooms(
          db,
          {
            ...v,
            after,
            steps: steps.map((s) => s.title),
            householdId: household.id,
            today: toISODate(now),
            now,
          },
          roomIds ?? [v.roomId],
        );
        // Temporada (0.94, QC1).
        if (season) for (const id of ids) setTaskSeason(db, id, season, now);
        router.back();
      }}
    />
  );
}
