import { ScreenPlaceholder } from '@/ui/ScreenPlaceholder';

export default function RutinasScreen() {
  return (
    <ScreenPlaceholder
      title="Rutinas"
      subtitle="Un aviso por rutina, no por tarea"
      phase={2}
      features={['Tareas agrupadas por franja horaria', 'Modo recorrer rutina con temporizador']}
    />
  );
}
