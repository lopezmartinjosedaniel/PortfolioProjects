import { useMemo } from 'react';
import { Animated, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { PALETTE, type Expression } from '@/domain/mascot';

import { useMascotColor } from './costume';
import { Mascot } from './Mascot';
import { useOnce, useReduceMotion } from './motion';

/** Estrella de cinco puntas en un lienzo de 20 × 20. */
const STAR = 'M10 1 L12.6 7 L19 7.6 L14.2 12 L15.6 18.4 L10 15 L4.4 18.4 L5.8 12 L1 7.6 L7.4 7 Z';
const STAR_COLORS = ['#F2B632', '#FFD966', '#F27E6B', '#FFFFFF'];

/** Hacia dónde sale cada estrella al aterrizar (ángulos en grados, 0 = derecha). */
export function starAngles(count: number): number[] {
  // En abanico por arriba, de izquierda a derecha.
  return Array.from({ length: count }, (_, i) => 200 + (140 / Math.max(1, count - 1)) * i);
}

/**
 * Hogarín que cae desde arriba, se aplasta al aterrizar y suelta estrellas (0.76, AN19, lienzo
 * 14.2): en las novedades y al empezar la bienvenida. Con «Quitar animaciones», el dibujo fijo.
 */
export function DropInMascot({
  expression,
  size,
  stars = 5,
  replayKey = 0,
}: {
  expression: Expression;
  size: number;
  stars?: number;
  /** Al cambiar, vuelve a caer (p. ej., cada paso de la bienvenida). */
  replayKey?: unknown;
}) {
  const still = useReduceMotion();
  const t = useOnce(1000, replayKey);
  const deep = PALETTE[useMascotColor()].deep;
  const angles = useMemo(() => starAngles(stars), [stars]);
  if (still) return <Mascot expression={expression} size={size} />;
  // Cae (0–0,4), se aplasta al tocar el suelo (0,4–0,55) y rebota hasta quedarse quieta.
  const at = [0, 0.4, 0.5, 0.65, 0.8, 1];
  const star = Math.max(10, size * 0.2);
  return (
    <View style={{ width: size, height: size }}>
      {angles.map((deg, i) => {
        const rad = (deg * Math.PI) / 180;
        const dist = size * (0.55 + (i % 2) * 0.15);
        const range = [0, 0.42, 1];
        return (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: size / 2 - star / 2,
              top: size * 0.7 - star / 2,
              opacity: t.interpolate({ inputRange: [0, 0.42, 0.5, 1], outputRange: [0, 0, 1, 0] }),
              transform: [
                {
                  translateX: t.interpolate({
                    inputRange: range,
                    outputRange: [0, 0, Math.cos(rad) * dist],
                  }),
                },
                {
                  translateY: t.interpolate({
                    inputRange: range,
                    outputRange: [0, 0, Math.sin(rad) * dist],
                  }),
                },
                {
                  rotate: t.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', `${i % 2 ? -160 : 160}deg`],
                  }),
                },
              ],
            }}
          >
            <Svg width={star} height={star} viewBox="0 0 20 20">
              <Path
                d={STAR}
                fill={STAR_COLORS[i % STAR_COLORS.length]}
                stroke={deep}
                strokeWidth={1.6}
                strokeLinejoin="round"
              />
            </Svg>
          </Animated.View>
        );
      })}
      <Animated.View
        style={{
          width: size,
          height: size,
          transformOrigin: '50% 100%',
          opacity: t.interpolate({
            inputRange: [0, 0.1],
            outputRange: [0, 1],
            extrapolate: 'clamp',
          }),
          transform: [
            {
              translateY: t.interpolate({
                inputRange: at,
                outputRange: [-size * 1.2, 0, 0, -size * 0.12, 0, 0],
              }),
            },
            {
              scaleX: t.interpolate({ inputRange: at, outputRange: [0.9, 1, 1.18, 0.95, 1.03, 1] }),
            },
            {
              scaleY: t.interpolate({ inputRange: at, outputRange: [1.1, 1, 0.8, 1.06, 0.98, 1] }),
            },
          ],
        }}
      >
        <Mascot expression={expression} size={size} extras={false} />
      </Animated.View>
    </View>
  );
}
