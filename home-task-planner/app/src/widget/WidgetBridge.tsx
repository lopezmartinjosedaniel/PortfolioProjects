import { useEffect } from 'react';
import { AppState } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';

import { db } from '@/db/client';
import { useTaskViews } from '@/db/hooks';
import { widgetData } from '@/db/widgetData';
import type { ISODate } from '@/domain/dates';
import { useToday } from '@/lib/useToday';

import { TodayWidget, WIDGET_NAME } from './TodayWidget';

export function refreshWidget(today: ISODate) {
  requestWidgetUpdate({
    widgetName: WIDGET_NAME,
    renderWidget: () => <TodayWidget data={widgetData(db, today)} />,
  }).catch((e: unknown) => console.warn('[widget] no se pudo actualizar', e));
}

/** Redibuja el widget cuando cambian las tareas en la app y al salir de ella. */
export function WidgetBridge() {
  const today = useToday();
  const { views } = useTaskViews(today);

  useEffect(() => {
    const handle = setTimeout(() => refreshWidget(today), 500);
    return () => clearTimeout(handle);
  }, [views, today]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') refreshWidget(today);
    });
    return () => sub.remove();
  }, [today]);

  return null;
}
