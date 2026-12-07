import { ScreenPlaceholder } from '@/ui/ScreenPlaceholder';

export default function HabitacionesScreen() {
  return (
    <ScreenPlaceholder
      title="Habitaciones"
      subtitle="Estado de cada estancia"
      phase={1}
      features={['Habitaciones con plantillas de tareas', 'Estado según la urgencia']}
    />
  );
}
