import { useEffect } from 'react';

import { db } from '@/db/client';
import { readFestiveSettings } from '@/db/festiveSettings';
import { useLocalSetting, useMascotOn } from '@/db/hooks';
import { refreshHolidays } from '@/calendar/holidays';
import { applyFestiveIcon } from '@/lib/festiveIcon';
import {
  FESTIVALS_KEY,
  FESTIVE_ICON_KEY,
  FESTIVE_KEY,
  HOLIDAYS_KEY,
  HOLIDAY_SOURCE_KEY,
  festiveCostume,
} from '@/domain/festive';
import { MASCOT_COLOR_KEY, parseMascotColor } from '@/domain/mascot';
import { ACCESSORY_KEY, parseAccessory, wornAccessory } from '@/domain/accessories';
import { unlockedIds } from '@/domain/achievements';
import { achievementsData } from '@/db/achievementsData';
import { useToday } from '@/lib/useToday';

import { setAccessory, setCostume, setMascotColor } from './costume';

/**
 * Pone a Hogarín el disfraz del día (0.47), salvo con «Disfraces en fiestas» apagado, y el color
 * elegido en Ajustes (0.74), y el accesorio del armario (0.107).
 */
export function CostumeBridge() {
  const today = useToday();
  const mascotOn = useMascotOn();
  const festive = useLocalSetting(FESTIVE_KEY) !== 'off';
  // Cambia el disfraz al cambiar las fiestas elegidas o los festivos leídos (0.101, SB5).
  const festivals = useLocalSetting(FESTIVALS_KEY);
  const source = useLocalSetting(HOLIDAY_SOURCE_KEY);
  const holidays = useLocalSetting(HOLIDAYS_KEY);
  const icon = useLocalSetting(FESTIVE_ICON_KEY) === '1';
  const color = parseMascotColor(useLocalSetting(MASCOT_COLOR_KEY));
  const chosen = parseAccessory(useLocalSetting(ACCESSORY_KEY));
  useEffect(() => {
    setMascotColor(color);
  }, [color]);
  useEffect(() => {
    // El accesorio del armario (0.107), si sigue desbloqueado.
    let worn = null;
    try {
      worn = chosen ? wornAccessory(chosen, unlockedIds(achievementsData(db, today).list)) : null;
    } catch {
      worn = null;
    }
    setAccessory(mascotOn ? worn : null);
  }, [chosen, mascotOn, today]);
  useEffect(() => {
    const costume = festive ? festiveCostume(today, readFestiveSettings(db)) : null;
    setCostume(mascotOn ? costume : null);
    // El icono lleva el mismo disfraz que Hogarín (IC1 A), solo si se pidió (IC2 A).
    applyFestiveIcon(icon ? costume : null);
  }, [mascotOn, festive, icon, today, festivals, source, holidays]);
  useEffect(() => {
    // Festivos del calendario del móvil: se vuelven a leer cada semana (SB5.1 A).
    if (festive && source === 'calendar') void refreshHolidays(today);
  }, [festive, source, today]);
  return null;
}
