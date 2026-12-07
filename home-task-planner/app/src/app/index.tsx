import { ScreenPlaceholder } from '@/ui/ScreenPlaceholder';

export default function HoyScreen() {
  return (
    <ScreenPlaceholder
      title="Hoy"
      subtitle="Lo que toca hoy y lo vencido"
      phase={1}
      features={['Tareas de hoy y vencidas', 'Barra de urgencia', 'Marcar como hecha o aplazar']}
    />
  );
}
