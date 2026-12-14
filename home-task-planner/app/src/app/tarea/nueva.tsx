import { router, useLocalSearchParams } from 'expo-router';

import { db } from '@/db/client';
import { useHousehold, useRooms } from '@/db/hooks';
import { createTaskInRooms } from '@/db/repo';
import { toISODate } from '@/domain/dates';
import { TaskForm } from '@/ui/TaskForm';

/**
 * Nueva tarea. Se pueden elegir varias habitaciones (también desde Habitaciones › Seleccionar,
 * que llega con ?rooms=id1,id2): se crea una tarea en cada una.
 */
export default function NuevaTarea() {
  const { roomId, rooms: roomsParam } = useLocalSearchParams<{ roomId?: string; rooms?: string }>();
  const { household } = useHousehold();
  const rooms = useRooms();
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
      }}
      rooms={rooms}
      submitLabel="Guardar tarea"
      onSubmit={({ roomIds, ...v }) => {
        const now = new Date();
        createTaskInRooms(
          db,
          { ...v, householdId: household.id, today: toISODate(now), now },
          roomIds ?? [v.roomId],
        );
        router.back();
      }}
    />
  );
}
