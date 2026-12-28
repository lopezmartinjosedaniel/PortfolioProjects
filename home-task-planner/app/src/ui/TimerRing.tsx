import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { hapticTick } from '@/lib/haptics';

import { spring } from './motion';
import { colors } from './theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Lo lleno del anillo: lo que va del tiempo estimado (lleno al llegar, no pasa de ahí). */
export function ringProgress(elapsedMs: number, estMinutes: number): number {
  if (estMinutes <= 0) return 0;
  return Math.min(1, Math.max(0, elapsedMs / (estMinutes * 60000)));
}

/** ¿Acaba de llegar al tiempo estimado? Solo al cruzarlo, no al abrir uno ya pasado. */
export function reachedEstimate(prev: number | null, next: number): boolean {
  return prev !== null && prev < 1 && next >= 1;
}

/**
 * El anillo del cronómetro (0.76, lienzo 14.3): con contorno, como Hogarín, se va llenando hasta el
 * tiempo estimado y, al llegar, late una vez con una vibración corta.
 */
export function TimerRing({
  elapsedMs,
  estMinutes,
  size = 232,
  children,
}: {
  elapsedMs: number;
  estMinutes: number;
  size?: number;
  children: ReactNode;
}) {
  const value = ringProgress(elapsedMs, estMinutes);
  const stroke = 12;
  const r = (size - stroke - 6) / 2;
  const length = 2 * Math.PI * r;
  const [pulse] = useState(() => new Animated.Value(1));
  const prev = useRef<number | null>(null);
  useEffect(() => {
    if (reachedEstimate(prev.current, value)) {
      hapticTick(true);
      pulse.setValue(1.08);
      spring(pulse, { toValue: 1, useNativeDriver: true, speed: 8, bounciness: 18 }).start();
    }
    prev.current = value;
  }, [value, pulse]);
  const c = size / 2;
  return (
    <Animated.View
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ scale: pulse }],
      }}
    >
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle
          cx={c}
          cy={c}
          r={r}
          stroke={colors.primaryDark}
          strokeWidth={stroke + 4}
          fill="none"
        />
        <Circle cx={c} cy={c} r={r} stroke={colors.track} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={c}
          cy={c}
          r={r}
          stroke={value >= 1 ? colors.primaryDark : colors.primary}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - value)}
          transform={`rotate(-90 ${c} ${c})`}
        />
      </Svg>
      <View style={{ alignItems: 'center' }}>{children}</View>
    </Animated.View>
  );
}
