import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { toISODate, type ISODate } from '@/domain/dates';

/** Fecha de hoy que se actualiza al volver a la app y al pasar la medianoche. */
export function useToday(): ISODate {
  const [today, setToday] = useState(() => toISODate(new Date()));
  useEffect(() => {
    const refresh = () => setToday(toISODate(new Date()));
    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    const timer = setInterval(refresh, 60_000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);
  return today;
}
