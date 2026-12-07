import { ScreenPlaceholder } from '@/ui/ScreenPlaceholder';

export default function HogarScreen() {
  return (
    <ScreenPlaceholder
      title="Hogar"
      subtitle="Reparto, miembros y ajustes"
      phase={3}
      features={[
        'Invitar por enlace o QR',
        'Reparto por carga y Ambos',
        'Ausencias, vacaciones y copia de seguridad',
      ]}
    />
  );
}
