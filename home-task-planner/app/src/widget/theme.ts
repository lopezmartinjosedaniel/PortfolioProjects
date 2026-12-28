import { Appearance } from 'react-native';

import { readThemePreference, resolveLook, type Look } from '@/ui/theme';

/**
 * Colores de los widgets (0.67, aprobado en el lienzo): siguen el tema de la app (o el del móvil
 * en «Automático»), con la misma paleta oscura y negro puro. Se eligen al dibujar cada widget.
 */
const light = {
  bg: '#FFFDF7',
  card: '#F4F1EA',
  ink: '#1C2321',
  soft: '#4A5551',
  title: '#1F5A41',
  green: '#2B7857',
  onGreen: '#FFFFFF',
  track: '#E3F1EA',
  button: '#ECE7DC',
  danger: '#B23A0B',
  overdue: '#D93025',
  pending: '#B87A00',
  done: '#2E9E6A',
  /** Marca de estado («!», «✓») sobre su color. */
  onStatus: '#FFFFFF',
  streakFrom: '#FFFDF7',
  streakTo: '#E9E0CB',
  streakInk: '#1C2220',
  streakSoft: '#3F4944',
  timeBg: '#DDEEE4',
  timeInk: '#12382A',
  timeSoft: '#2F5546',
  timeTrack: '#B7D6C5',
  timeFill: '#2E7D5B',
} as const;
export type WidgetPalette = { [K in keyof typeof light]: `#${string}` };

const dark: WidgetPalette = {
  bg: '#1A1F1D',
  card: '#232A27',
  ink: '#E8ECEA',
  soft: '#AEB8B3',
  title: '#8FD8B4',
  green: '#6FCB9F',
  onGreen: '#101412',
  track: '#2C4D3E',
  button: '#29302D',
  danger: '#FF8A5C',
  overdue: '#FF6B5E',
  pending: '#F3C66B',
  done: '#5BBE8F',
  onStatus: '#101412',
  streakFrom: '#1A1F1D',
  streakTo: '#2A2620',
  streakInk: '#E8ECEA',
  streakSoft: '#B9C2BE',
  timeBg: '#1E3A2E',
  timeInk: '#E8ECEA',
  timeSoft: '#B9CFC4',
  timeTrack: '#2C4D3E',
  timeFill: '#6FCB9F',
};

const black: WidgetPalette = {
  ...dark,
  bg: '#000000',
  card: '#121614',
  button: '#1A1F1D',
  streakFrom: '#000000',
  streakTo: '#14120F',
  timeBg: '#10251C',
  timeTrack: '#24463A',
};

export const widgetPalettes: Record<Look, WidgetPalette> = { light, dark, black };

/** Paleta con la que se dibuja ahora (la cambia `setWidgetLook` antes de cada dibujo). */
export const W: WidgetPalette = { ...light };

export function currentWidgetLook(): Look {
  try {
    return resolveLook(readThemePreference(), Appearance.getColorScheme());
  } catch {
    return 'light';
  }
}

export function setWidgetLook(look: Look = currentWidgetLook()) {
  Object.assign(W, widgetPalettes[look]);
}
