import { router, useLocalSearchParams } from 'expo-router';

import { db } from '@/db/client';
import { useHousehold, useRooms, useTaskViews } from '@/db/hooks';
import { createTaskInRooms } from '@/db/repo';
import { chainOptionsFor } from '@/domain/chains';
import { toISODate } from '@/domain/dates';
import { useToday } from '@/lib/useToday';
import { TaskForm } from '@/ui/TaskForm';

/**
 * Nueva tarea. Se pueden elegir varias habitaciones (también desde Habitaciones › Seleccionar,
 * que llega con ?rooms=id1,id2): se crea una tarea en cada una.
 */
export default function NuevaTarea() {
  const { roomId, rooms: roomsParam } = useLocalSearchParams<{ roomId?: string; rooms?: string }>();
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
        title: '',
        roomId: preselected[0] ?? '',
        roomIds: preselected,
        frequencyDays: 7,
        intensity: 2,
        oneOff: false,
        date: null,
        afterTaskId: null,
        afterDays: 1,
        recurrence: null,
        steps: [],
      }}
      rooms={rooms}
      chainOptions={chainOptionsFor(views, null)}
      submitLabel="Guardar tarea"
      onSubmit={({ roomIds, afterTaskId, afterDays, steps, ...v }) => {
        const now = new Date();
        const after = afterTaskId ? { taskId: afterTaskId, days: afterDays } : null;
        createTaskInRooms(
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
        router.back();
      }}
    />
  );
}
