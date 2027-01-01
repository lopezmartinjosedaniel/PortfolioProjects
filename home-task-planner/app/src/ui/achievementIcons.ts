import type Ionicons from '@expo/vector-icons/Ionicons';

type IconName = keyof typeof Ionicons.glyphMap;

/** Icono de cada familia de logros (Progreso y la pantalla de logros). */
export const ACHIEVEMENT_ICONS: Record<string, IconName> = {
  aldia: 'checkmark-done',
  semanas: 'calendar',
  constancia: 'flame',
  tareas: 'list',
  horas: 'time',
  afondo: 'sparkles',
  mano: 'hand-left',
  gracias: 'heart',
  casa: 'home',
  cuidar: 'construct',
  rutinas: 'repeat',
};
