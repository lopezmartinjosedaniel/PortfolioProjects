import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';

import { reduceMotion, spring } from './motion';

const seen = new Set<string>();

/**
 * ¿Es la primera vez que se abre esta pantalla desde que se abrió la app? (0.76): logros y
 * estadísticas solo crecen y cuentan la primera vez, no cada vez que se vuelve a ellas.
 */
export function firstVisit(key: string): boolean {
  if (seen.has(key)) return false;
  seen.add(key);
  return true;
}

/** Solo para las pruebas. */
export function resetVisits() {
  seen.clear();
}

/** {@link firstVisit} fijado al montar, y nunca con «Quitar animaciones». */
export function useFirstVisit(key: string): boolean {
  const [first] = useState(() => firstVisit(key) && !reduceMotion());
  return first;
}

/** El valor de una cifra que cuenta hacia arriba: frena al acercarse (sale de 0). */
export function countAt(target: number, t: number): number {
  const k = Math.min(1, Math.max(0, t));
  return Math.round(target * (1 - (1 - k) ** 3));
}

/** Cifra que cuenta hacia arriba al abrir (0.76). Con `on` falso, la cifra final sin más. */
export function useCountUp(target: number, on: boolean, ms = 700, delay = 150): number {
  const [value, setValue] = useState(on ? 0 : target);
  useEffect(() => {
    if (!on) return;
    let frame = 0;
    const start = Date.now() + delay;
    const step = () => {
      const t = (Date.now() - start) / ms;
      setValue(countAt(target, t));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, on, ms, delay]);
  return on ? value : target;
}

/** Un texto con una cifra entera que cuenta hacia arriba; si no es una cifra, el texto tal cual. */
export function CountUpText({ value, on }: { value: string; on: boolean }) {
  const numeric = /^\d+$/.test(value);
  const n = useCountUp(numeric ? Number(value) : 0, on && numeric);
  return <>{numeric ? String(n) : value}</>;
}

/**
 * Lo que crece desde abajo al abrir (barras de las estadísticas, 0.76): con un pequeño rebote y
 * una tras otra según `index`. Sin `on`, quieto.
 */
export function Grow({
  on,
  index = 0,
  axis = 'y',
  style,
  children,
}: {
  on: boolean;
  index?: number;
  /** 'x': crece desde la izquierda (barras de progreso). */
  axis?: 'x' | 'y';
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const [v] = useState(() => new Animated.Value(on ? 0 : 1));
  useEffect(() => {
    if (!on) return;
    const run = Animated.sequence([
      Animated.delay(150 + index * 50),
      spring(v, { toValue: 1, useNativeDriver: true, speed: 10, bounciness: 8 }),
    ]);
    run.start();
    return () => run.stop();
  }, [on, index, v]);
  const scale = v.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
    easing: Easing.linear,
  });
  return (
    <Animated.View
      style={[
        style,
        axis === 'y'
          ? { transformOrigin: '50% 100%', transform: [{ scaleY: scale }] }
          : { transformOrigin: '0% 50%', transform: [{ scaleX: scale }] },
      ]}
    >
      {children}
    </Animated.View>
  );
}
