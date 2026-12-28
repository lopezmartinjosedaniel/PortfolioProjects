import { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useLocalSetting } from '@/db/hooks';
import {
  confetti,
  confettiPalette,
  flutter,
  MAX_MS,
  trajectory,
  type ConfettiColor,
  type Piece,
} from '@/domain/confetti';
import { PALETTE } from '@/domain/mascot';

import { CONFETTI_KEY, endBurst, useBursts, type Burst } from './celebrations';
import { useMascotColor } from './costume';

/**
 * Capa del confeti (0.41; al estilo de Hogarín desde la 0.75), encima de todo y sin recoger
 * toques. No sale con «Quitar animaciones» del móvil ni con «Confeti al terminar» apagado en
 * Ajustes.
 */
export function Confetti() {
  const bursts = useBursts();
  const off = useLocalSetting(CONFETTI_KEY) === 'off';
  const accent = PALETTE[useMascotColor()];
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
  const palette = confettiPalette(accent);
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={StyleSheet.absoluteFill}
    >
      {bursts.map((b) => (
        <BurstLayer key={b.id} burst={b} palette={palette} ring={accent} />
      ))}
    </View>
  );
}

function BurstLayer({
  burst,
  palette,
  ring,
}: {
  burst: Burst;
  palette: ConfettiColor[];
  ring: { body: string; deep: string };
}) {
  const screen = useWindowDimensions();
  const [pieces] = useState(() =>
    confetti(burst.kind, screen, burst.origin).map((p) => ({ p, t: new Animated.Value(0) })),
  );
  const [wave] = useState(() => new Animated.Value(0));
  // Anillo que se abre desde el ✓ (tarea hecha) o la llama (racha).
  const showRing = !!burst.origin && (burst.kind === 'done' || burst.kind === 'streak');
  useEffect(() => {
    const all = Animated.parallel([
      ...pieces.map(({ p, t }) =>
        Animated.timing(t, {
          toValue: 1,
          duration: p.duration,
          delay: p.delay,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ),
      Animated.timing(wave, {
        toValue: 1,
        duration: 500,
        easing: Easing.bezier(0.2, 0.7, 0.3, 1),
        useNativeDriver: true,
      }),
    ]);
    all.start();
    const end = setTimeout(() => endBurst(burst.id), MAX_MS[burst.kind] + 100);
    return () => {
      all.stop();
      clearTimeout(end);
    };
  }, [pieces, wave, burst]);
  return (
    <>
      {showRing && burst.origin && <Ring at={burst.origin} wave={wave} color={ring} />}
      {pieces.map(({ p, t }, i) => (
        <PieceView key={i} p={p} t={t} color={palette[p.color] ?? palette[0]} />
      ))}
    </>
  );
}

const RING = 40;

function Ring({
  at,
  wave,
  color,
}: {
  at: { x: number; y: number };
  wave: Animated.Value;
  color: { body: string; deep: string };
}) {
  const scale = wave.interpolate({ inputRange: [0, 1], outputRange: [0.3, 2.2] });
  const opacity = wave.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] });
  return (
    <Animated.View
      style={[
        styles.ring,
        {
          left: at.x - RING / 2,
          top: at.y - RING / 2,
          borderColor: color.deep,
          opacity,
          transform: [{ scale }],
        },
      ]}
    >
      <View style={[styles.ringInner, { borderColor: color.body }]} />
    </Animated.View>
  );
}

const CHECK = 'M1.5 5.5 L4 8 L8.5 2';
const STAR = 'M5 0 L6.2 3.8 L10 5 L6.2 6.2 L5 10 L3.8 6.2 L0 5 L3.8 3.8 Z';

function PieceView({ p, t, color }: { p: Piece; t: Animated.Value; color: ConfettiColor }) {
  // Estallido: sube en arco (lift) y cae frenada; lluvia: cae y se mece.
  const { inputRange, x, y } = trajectory(p);
  const translateX = t.interpolate({ inputRange, outputRange: x });
  const translateY = t.interpolate({ inputRange, outputRange: y });
  const rotate = t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.rotate}deg`] });
  const opacity = t.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] });
  const turn = flutter(p);
  const flip = turn ? t.interpolate({ inputRange: turn.inputRange, outputRange: turn.scale }) : 1;
  const transform =
    p.shape === 'star'
      ? [{ translateX }, { translateY }, { rotate }, { scale: flip }]
      : [{ translateX }, { translateY }, { rotate }, { scaleY: flip }];
  const box = {
    position: 'absolute' as const,
    left: p.x - p.width / 2,
    top: p.y - p.height / 2,
    width: p.width,
    height: p.height,
    opacity,
    transform,
  };
  if (p.shape === 'check' || p.shape === 'star') {
    return (
      <Animated.View style={box}>
        <Svg width={p.width} height={p.height} viewBox="-1 -1 12 12">
          {p.shape === 'check' ? (
            <>
              <Path
                d={CHECK}
                stroke={color.deep}
                strokeWidth={4.2}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Path
                d={CHECK}
                stroke={color.fill}
                strokeWidth={2.2}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          ) : (
            <Path
              d={STAR}
              fill={color.fill}
              stroke={color.deep}
              strokeWidth={1.3}
              strokeLinejoin="round"
            />
          )}
        </Svg>
      </Animated.View>
    );
  }
  return (
    <Animated.View
      style={[
        box,
        {
          borderRadius: p.shape === 'dot' ? p.width / 2 : 4,
          backgroundColor: color.fill,
          borderWidth: 2,
          borderColor: color.deep,
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  ring: {
    position: 'absolute',
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    borderWidth: 2,
  },
  ringInner: { flex: 1, borderRadius: RING / 2, borderWidth: 4 },
});
