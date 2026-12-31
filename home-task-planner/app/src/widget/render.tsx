import type { WidgetData } from '@/db/widgetData';

import {
  STREAK_WIDGET,
  StreakWidget,
  TIME_WIDGET,
  TimeWidget,
  type WidgetSize,
} from './StatWidgets';
import type { Look } from '@/ui/theme';

import { setWidgetLook } from './theme';
import { TodayWidget, WIDGET_NAME } from './TodayWidget';

/** Todos los widgets de la app (los nombres de app.json). */
export const WIDGET_NAMES = [WIDGET_NAME, STREAK_WIDGET, TIME_WIDGET] as const;

/** El widget que toca según su nombre; uno desconocido se dibuja como el de Hoy. */
export function renderFor(name: string, data: WidgetData, size?: WidgetSize, look?: Look) {
  setWidgetLook(look);
  // Sin tamaño (o uno que Android aún no sabe: 0), cada widget usa el suyo por defecto.
  const known = size && size.width > 0 && size.height > 0 ? size : undefined;
  if (name === STREAK_WIDGET) return <StreakWidget data={data} size={known} />;
  if (name === TIME_WIDGET) return <TimeWidget data={data} size={known} />;
  return <TodayWidget data={data} size={known} />;
}
