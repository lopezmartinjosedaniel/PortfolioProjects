import { useEffect } from 'react';

import { useLocalSetting, useMascotOn } from '@/db/hooks';
import { FESTIVE_KEY, festiveCostume } from '@/domain/festive';
import { useToday } from '@/lib/useToday';

import { setCostume } from './costume';

/** Pone a Hogarín el disfraz del día (0.47), salvo con «Disfraces en fiestas» apagado. */
export function CostumeBridge() {
  const today = useToday();
  const mascotOn = useMascotOn();
  const festive = useLocalSetting(FESTIVE_KEY) !== 'off';
  const on = mascotOn && festive;
  useEffect(() => {
    setCostume(on ? festiveCostume(today) : null);
  }, [on, today]);
  return null;
}
