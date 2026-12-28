import { useLocalSearchParams } from 'expo-router';

import { TaskDetail } from '@/ui/TaskDetail';

/** Ficha de una tarea (pantalla); el contenido está en `ui/TaskDetail` (0.91, PA1). */
export default function FichaTarea() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TaskDetail id={id} />;
}
