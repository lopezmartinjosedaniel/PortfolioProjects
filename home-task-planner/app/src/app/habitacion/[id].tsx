import { useLocalSearchParams } from 'expo-router';

import { RoomDetail } from '@/ui/RoomDetail';

/** Una habitación (pantalla); el contenido está en `ui/RoomDetail` (0.91, PA1). */
export default function HabitacionDetalle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RoomDetail id={id} />;
}
