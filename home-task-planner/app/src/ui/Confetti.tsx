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
  DRAWN,
  flutter,
  maxMs,
  parseAmount,
  seasonFor,
  trajectory,
  type Amount,
  type ConfettiColor,
  type Piece,
  type Season,
} from '@/domain/confetti';
import { PALETTE } from '@/domain/mascot';

import { CONFETTI_KEY, endBurst, useBursts, type Burst } from './celebrations';
import { useCostume, useMascotColor } from './costume';

/**
 * Capa del confeti (0.41; al estilo de Hogarín desde la 0.75), encima de todo y sin recoger
 * toques. No sale con «Quitar animaciones» del móvil ni con «Confeti» en Nada en
 * Ajustes.
 */
export function Confetti() {
  const bursts = useBursts();
  const amount = parseAmount(useLocalSetting(CONFETTI_KEY));
  const season = seasonFor(useCostume());
  const off = amount === 'nada';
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
        <BurstLayer
          key={b.id}
          burst={b}
          palette={palette}
          ring={accent}
          amount={amount}
          season={season}
        />
      ))}
    </View>
  );
}

function BurstLayer({
  burst,
  palette,
  ring,
  amount,
  season,
}: {
  burst: Burst;
  palette: ConfettiColor[];
  ring: { body: string; deep: string };
  amount: Amount;
  season: Season | null;
}) {
  const screen = useWindowDimensions();
  const [pieces] = useState(() =>
    confetti(burst.kind, screen, burst.origin, Math.random, {
      amount,
      season,
      metal: burst.metal ?? null,
    }).map((p) => ({ p, t: new Animated.Value(0) })),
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
    const end = setTimeout(() => endBurst(burst.id), maxMs(burst.kind, amount) + 100);
    return () => {
      all.stop();
      clearTimeout(end);
    };
  }, [pieces, wave, burst, amount]);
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
/** Piezas de la 0.107 (CF1 A y CF2 A), en la caja de 0 a 10. */
const HEART =
  'M5 9 C1 6.2 0 4.4 0 3 C0 1.3 1.3 0.2 2.7 0.2 C3.7 0.2 4.5 0.8 5 1.7 C5.5 0.8 6.3 0.2 7.3 0.2 C8.7 0.2 10 1.3 10 3 C10 4.4 9 6.2 5 9 Z';
const HOUSE = 'M5 0.6 L9.6 4.6 L8.4 4.6 L8.4 9.4 L1.6 9.4 L1.6 4.6 L0.4 4.6 Z';
const HOUSE_CHECK = 'M3.3 6.6 L4.6 7.8 L6.9 5.3';
const FLAKE =
  'M5 0.5 L5 9.5 M1.1 2.75 L8.9 7.25 M1.1 7.25 L8.9 2.75 M3.8 1.2 L5 2.3 L6.2 1.2 M3.8 8.8 L5 7.7 L6.2 8.8';
const PUMPKIN =
  'M5 2.4 C8.6 2.4 10 4.2 10 6.2 C10 8.4 8 9.6 5 9.6 C2 9.6 0 8.4 0 6.2 C0 4.2 1.4 2.4 5 2.4 Z';
const PUMPKIN_LINES = 'M5 2.6 L5 9.4 M2.6 3 C1.8 5 1.8 7.6 2.8 9.2 M7.4 3 C8.2 5 8.2 7.6 7.2 9.2';
const STEM = 'M4.6 2.6 C4.6 1.6 5 0.8 6 0.4';
const LEAF = 'M1 9 C1 4 4 1 9.2 0.8 C9 6 6 9 1 9 Z';
const LEAF_VEIN = 'M1.4 8.6 L7.2 2.8';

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
  if (DRAWN.has(p.shape) && p.shape !== 'check' && p.shape !== 'star') {
    return (
      <Animated.View style={box}>
        <Svg width={p.width} height={p.height} viewBox="-1 -1 12 12">
          <Drawn shape={p.shape} color={color} />
        </Svg>
      </Animated.View>
    );
  }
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

/** Corazón, casita con ✓, copo, calabaza u hoja: planos y con contorno, como la mascota. */
function Drawn({ shape, color }: { shape: Piece['shape']; color: ConfettiColor }) {
  const line = {
    stroke: color.deep,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  switch (shape) {
    case 'heart':
      return <Path d={HEART} fill={color.fill} strokeWidth={1.2} {...line} />;
    case 'house':
      return (
        <>
          <Path d={HOUSE} fill={color.fill} strokeWidth={1.2} {...line} />
          <Path
            d={HOUSE_CHECK}
            fill="none"
            strokeWidth={1.4}
            stroke="#FFFFFF"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
    case 'flake':
      return (
        <>
          <Path d={FLAKE} fill="none" strokeWidth={2.6} {...line} />
          <Path
            d={FLAKE}
            fill="none"
            strokeWidth={1.2}
            stroke={color.fill}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
    case 'pumpkin':
      return (
        <>
          <Path d={STEM} fill="none" strokeWidth={1.6} stroke="#1E5E42" strokeLinecap="round" />
          <Path d={PUMPKIN} fill={color.fill} strokeWidth={1.1} {...line} />
          <Path d={PUMPKIN_LINES} fill="none" strokeWidth={0.8} {...line} />
        </>
      );
    case 'leaf':
      return (
        <>
          <Path d={LEAF} fill={color.fill} strokeWidth={1.1} {...line} />
          <Path d={LEAF_VEIN} fill="none" strokeWidth={0.8} {...line} />
        </>
      );
    default:
      return null;
  }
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
