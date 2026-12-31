import { useEffect } from 'react';
import { AppState } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';

import { db } from '@/db/client';
import { useLocalSetting, useMascotOn, useTaskViews } from '@/db/hooks';
import { widgetData } from '@/db/widgetData';
import type { ISODate } from '@/domain/dates';
import { MASCOT_COLOR_KEY } from '@/domain/mascot';
import { useToday } from '@/lib/useToday';

import { syncWidgetPreviews } from './festivePreview';
import { renderFor, WIDGET_NAMES } from './render';

/** Redibuja los tres widgets (Hoy, Racha y Tiempo de hoy) con los mismos datos. */
export function refreshWidget(today: ISODate) {
  const data = widgetData(db, today);
  for (const name of WIDGET_NAMES) {
    requestWidgetUpdate({
      widgetName: name,
      renderWidget: (info) => renderFor(name, data, info),
    }).catch((e: unknown) => console.warn('[widget] no se pudo actualizar', e));
  }
  // En fiestas, la previsualización del lanzador también va disfrazada (0.105.1).
  void syncWidgetPreviews(data);
}

/** Redibuja el widget cuando cambian las tareas en la app y al salir de ella. */
export function WidgetBridge() {
  const today = useToday();
  const { views } = useTaskViews(today);
  // Mostrar u ocultar a Hogarín en Ajustes también redibuja el widget (0.38).
  const mascot = useMascotOn();
  const mascotColor = useLocalSetting(MASCOT_COLOR_KEY);

  useEffect(() => {
    const handle = setTimeout(() => refreshWidget(today), 500);
    return () => clearTimeout(handle);
  }, [views, today, mascot, mascotColor]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') refreshWidget(today);
    });
    return () => sub.remove();
  }, [today]);

  return null;
}
