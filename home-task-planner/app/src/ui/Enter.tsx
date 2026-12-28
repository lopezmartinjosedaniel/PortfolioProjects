import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing } from 'react-native';

import { reduceMotion, timing } from './motion';

/** Solo entra escalonado lo que se pinta en este rato tras abrir la pantalla. */
export const ENTER_WINDOW_MS = 700;
/** Pausa entre una fila y la siguiente; desde la novena, todas a la vez. */
export const ENTER_STEP_MS = 45;
const MAX_STEPS = 8;

/** Retraso de la fila `index`, o null si ya no toca animarla. */
export function enterDelay(index: number, sinceMs: number, nowMs: number): number | null {
  if (nowMs - sinceMs > ENTER_WINDOW_MS) return null;
  return Math.min(Math.max(index, 0), MAX_STEPS) * ENTER_STEP_MS;
}

/** Hora de apertura de la pantalla, para `Enter`. */
export function useScreenStart(): number {
  const [since] = useState(Date.now);
  return since;
}

/**
 * Entrada escalonada (0.75, lienzo 13.3): al abrir una lista, las filas suben un poco y
 * aparecen una tras otra. Lo que llega después (una tarea nueva, una que pasa a «Hechas hoy»)
 * aparece sin más. Con «Quitar animaciones», nada se mueve.
 */
export function Enter({
  index,
  since,
  children,
}: {
  index: number;
  since: number;
  children: ReactNode;
}) {
  const [anim] = useState(() => {
    const delay = reduceMotion() ? null : enterDelay(index, since, Date.now());
    return delay === null ? null : { value: new Animated.Value(0), delay };
  });
  useEffect(() => {
    if (!anim) return;
    const run = timing(anim.value, {
      toValue: 1,
      duration: 300,
      delay: anim.delay,
      easing: Easing.out(Easing.back(1.4)),
      useNativeDriver: true,
    });
    run.start();
    return () => run.stop();
  }, [anim]);
  if (!anim) return <>{children}</>;
  return (
    <Animated.View
      style={{
        opacity: anim.value.interpolate({
          inputRange: [0, 0.6, 1],
          outputRange: [0, 1, 1],
          extrapolate: 'clamp',
        }),
        transform: [
          { translateY: anim.value.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}
