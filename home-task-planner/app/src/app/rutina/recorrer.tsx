import { useLocalSearchParams } from 'expo-router';

import { useRoutineViews, useTaskViews } from '@/db/hooks';
import { useToday } from '@/lib/useToday';
import { Recorrido } from '@/ui/Recorrido';

/** Modo rutina (espec. M8): recorre las tareas de la rutina con temporizador encadenado. */
export default function RecorrerRutina() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const today = useToday();
  const { views } = useTaskViews(today);
  const routine = useRoutineViews(today, views).find((r) => r.id === id);
  if (!routine) return null;
  return (
    <Recorrido
      runId={routine.id}
      title={routine.name}
      pending={routine.pending.map((t) => t.id)}
      views={views}
      what="la rutina"
      emptyBody="Hoy no queda ninguna tarea de esta rutina."
    />
  );
}
