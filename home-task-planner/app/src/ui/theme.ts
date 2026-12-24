import { Appearance, PixelRatio } from 'react-native';

import { systemColors } from '@/lib/androidExtras';

import { dynamicPalette, readColorSource } from './dynamicColor';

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
  /** Tercer nivel de superficie (0.67): hojas inferiores y controles sobre tarjetas. */
  raised: '#FFFFFF',
  /** Botón desactivado (0.67): fondo neutro y texto legible, en lugar de transparencia. */
  disabledBg: '#ECE7DC',
  disabledText: '#5B6661',
  /** Tarjeta del día en Hoy: fondo, texto, texto suave, anillo y pista del anillo. */
  heroBg: '#1F5A41',
  heroText: '#FFFFFF',
  heroSoft: '#D5ECE0',
  heroRing: '#8FD8B4',
  heroTrack: '#3FA37A59',
  /** Marca de estado sobre su color (vencida «!», hecha «✓»). */
  onStatus: '#FFFFFF',
} as const;

/** Misma forma que la paleta clara, con cualquier color «#…». */
export type Palette = {
  [K in keyof typeof light]: (typeof light)[K] extends readonly string[] ? readonly Hex[] : Hex;
};

// Oscuro (0.67, aprobado en el lienzo): tres niveles de superficie y la tarjeta del día suave.
const dark: Palette = {
  background: '#101412',
  surface: '#1A1F1D',
  ink: '#E8ECEA',
  inkMuted: '#C2CAC6',
  textSecondary: '#AEB8B3',
  border: '#3A4440',
  divider: '#29302D',
  track: '#29302D',
  control: '#7E8A85',
  primary: '#6FCB9F',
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
  urgencyOverdue: '#FF6B5E',
  statusOverdue: '#FF6B5E',
  statusPending: '#F3C66B',
  statusDone: '#5BBE8F',
  vacation: '#8E9BAA',
  vacationSoft: '#2A3038',
  raised: '#232A27',
  disabledBg: '#29302D',
  disabledText: '#AEB8B3',
  heroBg: '#1E3A2E',
  heroText: '#E8ECEA',
  heroSoft: '#B9CFC4',
  heroRing: '#8FD8B4',
  heroTrack: '#2C4D3E',
  onStatus: '#101412',
};

/** Negro puro (0.67): el oscuro con fondo negro, para pantallas OLED. */
const black: Palette = {
  ...dark,
  background: '#000000',
  surface: '#121614',
  raised: '#1A1F1D',
  border: '#33403B',
  divider: '#202724',
  track: '#202724',
  primarySoft: '#14281F',
  heroBg: '#10251C',
  heroTrack: '#24463A',
  vacationSoft: '#1E242B',
};

export type ThemePreference = 'auto' | 'light' | 'dark' | 'black';
/** Lo que se pinta: claro, oscuro o negro puro. */
export type Look = 'light' | 'dark' | 'black';

/** Clave en localStorage (síncrono: se lee antes de pintar nada; lo instala index.ts). */
export const THEME_KEY = 'hogarin.theme';

export function readThemePreference(): ThemePreference {
  try {
    const v = globalThis.localStorage?.getItem(THEME_KEY);
    return v === 'light' || v === 'dark' || v === 'black' ? v : 'auto';
  } catch {
    return 'auto';
  }
}

export function resolveScheme(
  preference: ThemePreference,
  system: string | null | undefined,
): 'light' | 'dark' {
  if (preference === 'black') return 'dark';
  if (preference !== 'auto') return preference;
  return system === 'dark' ? 'dark' : 'light';
}

export function resolveLook(preference: ThemePreference, system: string | null | undefined): Look {
  return preference === 'black' ? 'black' : resolveScheme(preference, system);
}

/** Tema con el que arrancó la app. */
export const scheme = resolveScheme(readThemePreference(), Appearance.getColorScheme());
export const look = resolveLook(readThemePreference(), Appearance.getColorScheme());
export const isDark = scheme === 'dark';

const basePalette: Palette = look === 'black' ? black : isDark ? dark : light;
/** «Verde de Hogarín» o «Colores del móvil» (0.73): se elige al arrancar, como el tema. */
export const colorSource = readColorSource();
export const colors: Palette =
  colorSource === 'movil' ? dynamicPalette(basePalette, systemColors(), look) : basePalette;
export const palettes = { light, dark, black };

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

/**
 * Letra grande (0.67, WCAG 1.4.4): el texto sigue el tamaño del móvil (Android llega a 2×), pero
 * los títulos se quedan en 1,5× como mucho para que quepan las tareas. Se calcula al cargar;
 * si el tamaño cambia, ThemeBridge recarga la app.
 */
export const MAX_HEADING_SCALE = 1.5;
export const fontScale = (() => {
  try {
    return PixelRatio.getFontScale() || 1;
  } catch {
    return 1;
  }
})();

/** Tamaño de un título: con letra grande, crece como mucho hasta 1,5×. */
export function heading(size: number, scale = fontScale): number {
  return scale > MAX_HEADING_SCALE
    ? Math.round((size * MAX_HEADING_SCALE * 10) / scale) / 10
    : size;
}

/**
 * Líneas de un texto que hoy se corta con «…» (0.67): con letra grande, puede bajar de línea
 * (dos más) en lugar de cortarse.
 */
export function fitLines(lines: number, scale = fontScale): number {
  return scale > 1.15 ? lines + 2 : lines;
}
