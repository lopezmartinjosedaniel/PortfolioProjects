/**
 * Pantallas que se abren en el panel de la derecha en Hogar y Ajustes con la tablet (0.110, lienzo
 * de UX 53, PL2 A). Las demás (formularios que vuelven atrás al guardar, como Reportar o Bajar el
 * ritmo, o con datos propios, como Invitar) se siguen abriendo a pantalla completa.
 */
export const PANE_TITLES = {
  '/gastos': 'Gastos del hogar',
  '/reparto': 'Reparto de la semana',
  '/ayuda': 'Pregúntale a Hogarín',
  '/tu': 'Lo tuyo',
  '/privacidad': 'Privacidad y tus datos',
  '/copia': 'Copia de seguridad',
  '/analisis': 'Análisis de uso',
  '/comprobar-avisos': 'Comprobar avisos',
  '/fiestas': 'Disfraces en fiestas',
} as const;

export type PaneRoute = keyof typeof PANE_TITLES;

export function isPaneRoute(route: string): route is PaneRoute {
  return Object.prototype.hasOwnProperty.call(PANE_TITLES, route);
}
