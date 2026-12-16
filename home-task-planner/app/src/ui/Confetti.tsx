import { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { useLocalSetting } from '@/db/hooks';
import { confetti, CONFETTI_COLORS, MAX_MS, trajectory, type Piece } from '@/domain/confetti';

import { CONFETTI_KEY, endBurst, useBursts, type Burst } from './celebrations';

/**
 * Capa del confeti (0.41), encima de todo y sin recoger toques. No sale con «Quitar animaciones»
 * del móvil ni con «Confeti al terminar» apagado en Ajustes.
 */
export function Confetti() {
  const bursts = useBursts();
  const off = useLocalSetting(CONFETTI_KEY) === 'off';
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduce)
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  const skip = off || reduce;
  useEffect(() => {
    // Sin animación, se descartan al momento.
    if (skip) bursts.forEach((b) => endBurst(b.id));
  }, [skip, bursts]);
  if (skip || bursts.length === 0) return null;
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={StyleSheet.absoluteFill}
    >
      {bursts.map((b) => (
        <BurstLayer key={b.id} burst={b} />
      ))}
    </View>
  );
}

function BurstLayer({ burst }: { burst: Burst }) {
  const screen = useWindowDimensions();
  const [pieces] = useState(() =>
    confetti(burst.kind, screen, burst.origin).map((p) => ({ p, t: new Animated.Value(0) })),
  );
  useEffect(() => {
    const all = Animated.parallel(
      pieces.map(({ p, t }) =>
        Animated.timing(t, {
          toValue: 1,
          duration: p.duration,
          delay: p.delay,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ),
    );
    all.start();
    const end = setTimeout(() => endBurst(burst.id), MAX_MS[burst.kind] + 100);
    return () => {
      all.stop();
      clearTimeout(end);
    };
  }, [pieces, burst]);
  return (
    <>
      {pieces.map(({ p, t }, i) => (
        <PieceView key={i} p={p} t={t} />
      ))}
    </>
  );
}

function PieceView({ p, t }: { p: Piece; t: Animated.Value }) {
  // Estallido: sube en arco (lift) y cae; lluvia: cae recta con algo de deriva.
  const { inputRange, x, y } = trajectory(p);
  const translateX = t.interpolate({ inputRange, outputRange: x });
  const translateY = t.interpolate({ inputRange, outputRange: y });
  const rotate = t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.rotate}deg`] });
  const opacity = t.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] });
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: p.x - p.width / 2,
        top: p.y - p.height / 2,
        width: p.width,
        height: p.height,
        borderRadius: p.round ? p.width / 2 : 1.5,
        backgroundColor: CONFETTI_COLORS[p.color],
        opacity,
        transform: [{ translateX }, { translateY }, { rotate }],
      }}
    />
  );
}
