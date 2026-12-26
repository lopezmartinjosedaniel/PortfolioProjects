import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, AppState } from 'react-native';

import { powerSaveMode } from '@/lib/androidExtras';

/**
 * «Quitar animaciones» del móvil (0.67, WCAG 2.3.3): con la opción activa, los movimientos
 * (filas, hojas, trofeos, celebración) se saltan y lo nuevo aparece sin moverse.
 */
let reduced = false;
try {
  AccessibilityInfo.isReduceMotionEnabled()
    .then((on) => {
      reduced = on;
    })
    .catch(() => undefined);
  AccessibilityInfo.addEventListener('reduceMotionChanged', (on: boolean) => {
    reduced = on;
  });
} catch {
  // Sin el módulo nativo (tests): con animaciones.
}

export function reduceMotion(): boolean {
  return reduced;
}

/** Para pruebas. */
export function setReduceMotionForTests(on: boolean) {
  reduced = on;
}

type Spring = Animated.SpringAnimationConfig;
type Timing = Animated.TimingAnimationConfig;

/** `Animated.spring`, o un salto directo si se han quitado las animaciones. */
export function spring(value: Animated.Value, config: Spring): Animated.CompositeAnimation {
  if (!reduced) return Animated.spring(value, config);
  return Animated.timing(value, {
    toValue: config.toValue,
    duration: 0,
    useNativeDriver: config.useNativeDriver,
  });
}

/** `Animated.timing`, sin duración si se han quitado las animaciones. */
export function timing(value: Animated.Value, config: Timing): Animated.CompositeAnimation {
  return Animated.timing(value, reduced ? { ...config, duration: 0, delay: 0 } : config);
}

/** El ajuste en vivo, para lo que se decide al pintar (por ejemplo, cómo entra una hoja). */
export function useReduceMotion(): boolean {
  const [on, setOn] = useState(reduced);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => alive && setOn(v))
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setOn);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return on;
}

/** El ahorro de batería, revisado cada vez que se vuelve a la app (0.75). */
export function usePowerSave(): boolean {
  const [on, setOn] = useState(powerSaveMode);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setOn(powerSaveMode());
    });
    return () => sub.remove();
  }, []);
  return on;
}

/** ¿Puede haber movimiento en bucle (respirar, zetas, humo)? No con «Quitar animaciones» ni con el ahorro de batería. */
export function loopsAllowed(reduce: boolean, powerSave: boolean): boolean {
  return !reduce && !powerSave;
}

/** El ajuste en vivo de {@link loopsAllowed}. */
export function useLoops(): boolean {
  const reduce = useReduceMotion();
  const powerSave = usePowerSave();
  return loopsAllowed(reduce, powerSave);
}

/** Un valor que va de 0 a 1 en bucle, `ms` cada vuelta, empezando tras `delay`; quieto si `on` es falso. */
export function useLoop(on: boolean, ms: number, delay = 0): Animated.Value {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!on) {
      v.setValue(0);
      return;
    }
    const run = Animated.sequence([
      Animated.delay(delay),
      Animated.loop(Animated.timing(v, { toValue: 1, duration: ms, useNativeDriver: true })),
    ]);
    run.start();
    return () => run.stop();
  }, [on, ms, delay, v]);
  return v;
}

/** Un valor que va de 0 a 1 una vez al montar (o cuando cambia `key`). Con «Quitar animaciones», salta al final. */
export function useOnce(ms: number, key: unknown = 0, delay = 0): Animated.Value {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    v.setValue(0);
    const run = timing(v, { toValue: 1, duration: ms, delay, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [key, ms, delay, v]);
  return v;
}

/** El temblor de un error (0.76): a los lados, como un «no» con la cabeza. */
export const SHAKE = {
  inputRange: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
  outputRange: [0, -2, 4, -7, 7, -7, 7, -7, 4, -2, 0],
};
