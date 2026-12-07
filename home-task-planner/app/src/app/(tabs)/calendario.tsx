import { ScreenPlaceholder } from '@/ui/ScreenPlaceholder';

export default function CalendarioScreen() {
  return (
    <ScreenPlaceholder
      title="Calendario"
      subtitle="Quién hizo qué y qué toca"
      phase={4}
      features={[
        'Vista semana y mes',
        'Historial por persona y Ambos',
        'Planificar tareas y rutinas',
      ]}
    />
  );
}
