import { Appearance } from 'react-native';

/**
 * Paletas de Hogarín (claro y oscuro). La app elige una al arrancar: la del ajuste de Hogar
 * (Automático, Claro u Oscuro) y, en Automático, la del sistema. Los estilos se calculan una
 * vez al cargar cada pantalla, así que cambiar de tema recarga la app (ui/ThemeBridge.tsx).
 */
type Hex = `#${string}`;

// Paleta cálida (0.55): fondo crema, bordes y pistas tostados y el girasol de acento.
const light = {
  background: '#F4F1EA',
  surface: '#FFFFFF',
  ink: '#1C2321',
  inkMuted: '#4A5551',
  textSecondary: '#5B6661',
  border: '#D9D1BF',
  divider: '#E8E2D5',
  track: '#ECE7DC',
  /** Borde de casillas y controles sin marcar. */
  control: '#7D8883',
  // Un punto más oscuro que el del logo (#2E7D5B): sobre crema llega al 4,5 de contraste.
  primary: '#2B7857',
  primaryDark: '#1F5A41',
  primarySoft: '#E3F1EA',
  /** Verde hoja: rellenos alegres (anillos, barras) junto al verde principal. */
  leaf: '#3FA37A',
  /** Girasol: solo como relleno (racha, logros); como texto no llega al contraste. */
  sunflower: '#F2B632',
  onSunflower: '#1C2321',
  /** Texto sobre colores fijos (personas, «Ambos»): siempre blanco. */
  onAccent: '#FFFFFF',
  /** Texto secundario y acentos sobre fondos `ink` (temporizador, avisos con deshacer). */
  onInkMuted: '#D5DBD8',
  onInkAccent: '#8FD3B4',
  danger: '#B23A0B',
  dangerText: '#8A2F08',
  dangerSoft: '#FBE9DF',
  warningText: '#8A4B08',
  warningSoft: '#FFF4E0',
  ana: '#2E7D5B',
  luis: '#3B5BA9',
  // Ámbar oscuro: el blanco encima («Ambos») se lee (0.42).
  both: '#A15C00',
  /** Tonos de la vista mes (minutos hechos), de menos a más; un solo tono de verde. */
  shades: ['#DCEFE5', '#B5DEC9', '#7FC3A2', '#3F9A70', '#1F5A41'],
  /** Insignias de logros conseguidas (una por familia) y el texto encima. */
  badges: ['#2E7D5B', '#9A6700', '#C2410C', '#3B5BA9', '#7C3AED'],
  onBadge: '#FFFFFF',
  urgencyLow: '#3FA37A',
  urgencyMid: '#B7791F',
  urgencyHigh: '#DD6B0F',
  /** Barra de una tarea vencida (0.49). */
  urgencyOverdue: '#C5221F',
  /** Puntos de estado del widget: vencida, pendiente y hecha. */
  statusOverdue: '#D93025',
  statusPending: '#B87A00',
  statusDone: '#2E9E6A',
  /** Vacaciones y ausencias en el calendario: neutro, no se confunde con las personas. */
  vacation: '#7A8796',
  vacationSoft: '#E9EDF1',
} as const;

/** Misma forma que la paleta clara, con cualquier color «#…». */
export type Palette = {
  [K in keyof typeof light]: (typeof light)[K] extends readonly string[] ? readonly Hex[] : Hex;
};

const dark: Palette = {
  background: '#121614',
  surface: '#1C2220',
  ink: '#E8ECEA',
  inkMuted: '#C2CAC6',
  textSecondary: '#A3ADA8',
  border: '#3A4440',
  divider: '#2A322F',
  track: '#2A322F',
  control: '#6B7772',
  primary: '#5BBE8F',
  primaryDark: '#8FD8B4',
  primarySoft: '#1E3A2E',
  leaf: '#4FB386',
  sunflower: '#F2B632',
  onSunflower: '#1C2321',
  onAccent: '#FFFFFF',
  onInkMuted: '#4A5551',
  onInkAccent: '#1F5A41',
  danger: '#FF8A5C',
  dangerText: '#FFB59A',
  dangerSoft: '#3A2218',
  warningText: '#F3C66B',
  warningSoft: '#3A2E14',
  ana: '#2E7D5B',
  luis: '#3B5BA9',
  // Ámbar oscuro: el blanco encima («Ambos») se lee (0.42).
  both: '#A15C00',
  // En oscuro, más minutos = más claro.
  shades: ['#1E3A2E', '#24533F', '#2E7D5B', '#4FB386', '#8FD8B4'],
  badges: ['#5BBE8F', '#F3C66B', '#F0703F', '#8FA8E8', '#B794F6'],
  onBadge: '#121614',
  urgencyLow: '#4FB386',
  urgencyMid: '#E3A33B',
  urgencyHigh: '#F28C38',
  urgencyOverdue: '#FF5A4E',
  statusOverdue: '#FF6B5E',
  statusPending: '#F3C66B',
  statusDone: '#5BBE8F',
  vacation: '#8E9BAA',
  vacationSoft: '#2A3038',
};

export type ThemePreference = 'auto' | 'light' | 'dark';

/** Clave en localStorage (síncrono: se lee antes de pintar nada; lo instala index.ts). */
export const THEME_KEY = 'hogarin.theme';

export function readThemePreference(): ThemePreference {
  try {
    const v = globalThis.localStorage?.getItem(THEME_KEY);
    return v === 'light' || v === 'dark' ? v : 'auto';
  } catch {
    return 'auto';
  }
}

export function resolveScheme(
  preference: ThemePreference,
  system: string | null | undefined,
): 'light' | 'dark' {
  if (preference !== 'auto') return preference;
  return system === 'dark' ? 'dark' : 'light';
}

/** Tema con el que arrancó la app. */
export const scheme = resolveScheme(readThemePreference(), Appearance.getColorScheme());
export const isDark = scheme === 'dark';

export const colors: Palette = isDark ? dark : light;
export const palettes = { light, dark };

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;

export const radius = { sm: 10, md: 14, lg: 16, xl: 20, pill: 999 } as const;

/**
 * Letra de los títulos (0.55): Nunito, redondeada y cálida, va incrustada en la app
 * (`assets/fonts`, plugin expo-font). En Android el nombre es el del archivo; con ella no se pone
 * `fontWeight`, que ya va en el propio archivo. El texto sigue con la del sistema.
 */
export const fonts = {
  heading: 'Nunito_800ExtraBold',
  display: 'Nunito_900Black',
} as const;
