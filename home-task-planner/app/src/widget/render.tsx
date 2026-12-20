import type { WidgetData } from '@/db/widgetData';

import { STREAK_WIDGET, StreakWidget, TIME_WIDGET, TimeWidget } from './StatWidgets';
import { TodayWidget, WIDGET_NAME } from './TodayWidget';

/** Todos los widgets de la app (los nombres de app.json). */
export const WIDGET_NAMES = [WIDGET_NAME, STREAK_WIDGET, TIME_WIDGET] as const;

/** El widget que toca según su nombre; uno desconocido se dibuja como el de Hoy. */
export function renderFor(name: string, data: WidgetData) {
  if (name === STREAK_WIDGET) return <StreakWidget data={data} />;
  if (name === TIME_WIDGET) return <TimeWidget data={data} />;
  return <TodayWidget data={data} />;
}
