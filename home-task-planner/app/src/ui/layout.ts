import { useWindowDimensions, type ViewStyle } from 'react-native';

/**
 * Pantallas anchas (0.91, PA1; lienzo de UX 27). Clases de ancho de Material 3:
 * - compacta (< 600 dp): el móvil, como siempre;
 * - media (600–839 dp): tablet pequeña o plegable abierto; el contenido, en una columna centrada;
 * - expandida (≥ 840 dp): tablet en horizontal; Hoy, Casa, Calendario y Hogar (0.110), en lista y
 *   detalle; Ajustes también.
 */
export type LayoutClass = 'compact' | 'medium' | 'expanded';

export const MEDIUM_MIN = 600;
export const EXPANDED_MIN = 840;
/** Ancho máximo de la columna centrada. */
export const CONTENT_MAX = 640;
/** Ancho de la lista cuando va a la izquierda del detalle. */
export const LIST_PANE = 400;
/** Pestañas con lista y detalle en pantallas expandidas. */
export const TWO_PANE_TABS = new Set(['index', 'habitaciones', 'calendario', 'hogar']);

export function layoutClass(width: number): LayoutClass {
  if (width >= EXPANDED_MIN) return 'expanded';
  if (width >= MEDIUM_MIN) return 'medium';
  return 'compact';
}

export function useLayoutClass(): LayoutClass {
  const { width } = useWindowDimensions();
  return layoutClass(width);
}

/** Estilo de una pantalla con columna centrada; nada en el móvil. */
export function centeredStyle(cls: LayoutClass): ViewStyle | undefined {
  return cls === 'compact'
    ? undefined
    : { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center' };
}

/** Si una pestaña va en dos paneles o en una columna (centrada si la pantalla es ancha). */
export function tabUsesTwoPanes(cls: LayoutClass, tab: string): boolean {
  return cls === 'expanded' && TWO_PANE_TABS.has(tab);
}

/** La barra de pestañas va al lado desde la tablet pequeña (0.110, PL2 A; riel de Material 3). */
export function tabBarOnSide(cls: LayoutClass): boolean {
  return cls !== 'compact';
}
