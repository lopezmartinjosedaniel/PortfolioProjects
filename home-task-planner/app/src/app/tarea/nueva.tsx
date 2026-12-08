import { router, useLocalSearchParams } from 'expo-router';

import { db } from '@/db/client';
import { useHousehold, useRooms } from '@/db/hooks';
import { createTask } from '@/db/repo';
import { toISODate } from '@/domain/dates';
import { TaskForm } from '@/ui/TaskForm';

export default function NuevaTarea() {
  const { roomId } = useLocalSearchParams<{ roomId?: string }>();
  const { household } = useHousehold();
  const rooms = useRooms();
  if (!household || rooms.length === 0) return null;

  return (
    <TaskForm
      initial={{
        title: '',
        roomId: roomId ?? rooms[0].id,
        frequencyDays: 7,
        intensity: 2,
        oneOff: false,
        date: null,
      }}
      rooms={rooms}
      submitLabel="Guardar tarea"
      onSubmit={(v) => {
        const now = new Date();
        createTask(db, { ...v, householdId: household.id, today: toISODate(now), now });
        router.back();
      }}
    />
  );
}
