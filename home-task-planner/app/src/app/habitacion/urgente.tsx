import { useLocalSearchParams } from 'expo-router';

import { useTaskViews } from '@/db/hooks';
import { roomRunId, urgentTasks } from '@/domain/urgentRun';
import { useToday } from '@/lib/useToday';
import { Recorrido } from '@/ui/Recorrido';

/**
 * «Hacer lo urgente» (espec. HU3.1): recorre las tareas vencidas y de hoy de la habitación
 * con el temporizador, como una rutina.
 */
export default function HacerLoUrgente() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const today = useToday();
  const { views, roomViews } = useTaskViews(today);
  const room = roomViews.find((r) => r.id === id);
  if (!room) return null;
  // Recorrido fija la lista al empezar: completar tareas no la reordena.
  const pending = urgentTasks(views, room.id).map((t) => t.id);
  return (
    <Recorrido
      runId={roomRunId(room.id)}
      title={`Lo urgente · ${room.name}`}
      pending={pending}
      views={views}
      what="lo urgente"
      emptyBody="En esta habitación no queda nada vencido ni para hoy."
    />
  );
}
