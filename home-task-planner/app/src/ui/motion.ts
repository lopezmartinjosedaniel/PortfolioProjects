import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated } from 'react-native';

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
