import { useEffect } from 'react';

import { useLocalSetting, useMascotOn } from '@/db/hooks';
import { FESTIVE_KEY, festiveCostume } from '@/domain/festive';
import { MASCOT_COLOR_KEY, parseMascotColor } from '@/domain/mascot';
import { useToday } from '@/lib/useToday';

import { setCostume, setMascotColor } from './costume';

/**
 * Pone a Hogarín el disfraz del día (0.47), salvo con «Disfraces en fiestas» apagado, y el color
 * elegido en Ajustes (0.74).
 */
export function CostumeBridge() {
  const today = useToday();
  const mascotOn = useMascotOn();
  const festive = useLocalSetting(FESTIVE_KEY) !== 'off';
  const on = mascotOn && festive;
  const color = parseMascotColor(useLocalSetting(MASCOT_COLOR_KEY));
  useEffect(() => {
    setMascotColor(color);
  }, [color]);
  useEffect(() => {
    setCostume(on ? festiveCostume(today) : null);
  }, [on, today]);
  return null;
}
