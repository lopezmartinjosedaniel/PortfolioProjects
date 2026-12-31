import { Animated, Easing, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { mascotPoint, PALETTE, type CanvasExtra, type Expression } from '@/domain/mascot';

import { useCostume, useMascotColor } from './costume';
import { Mascot } from './Mascot';
import { useLoop, useLoops, useOnce } from './motion';

/** Qué hace cada cara (0.76, lienzo 14.2). */
export type Life = 'breathe' | 'sleep' | 'think' | 'shiver' | 'hop';
export function lifeOf(expression: Expression): Life {
  switch (expression) {
    case 'sleepy':
      return 'sleep';
    case 'thinking':
      return 'think';
    case 'worried':
      return 'shiver';
    case 'surprised':
    case 'celebrate':
      return 'hop';
    default:
      return 'breathe';
  }
}

/** Zetas: dónde salen (espacio de 200 × 200), tamaño relativo y retraso. */
const ZS = [
  { x: 164, y: 30, k: 0.13, delay: 0 },
  { x: 168, y: 26, k: 0.17, delay: 800 },
  { x: 172, y: 22, k: 0.11, delay: 1600 },
];
/** Burbujas de pensar: centro (espacio de 200 × 200) y radio. */
const BUBBLES = [
  { x: 168, y: 40, r: 6 },
  { x: 184, y: 20, r: 9 },
  { x: 202, y: -6, r: 13 },
];

/**
 * Hogarín «vivo» en las listas vacías y en la ayuda (0.76, lienzo 14.2): dormido suelta zetas que
 * suben; pensando, burbujas que aparecen una tras otra y ladea la cabeza; preocupado, tiembla al
 * salir; sorprendido o celebrando, da un salto; si no, respira. Sin bucles con «Quitar
 * animaciones» ni con el ahorro de batería: entonces es el dibujo fijo de siempre.
 */
export function AliveMascot({ expression, size }: { expression: Expression; size: number }) {
  const loops = useLoops();
  const life = lifeOf(expression);
  const deep = PALETTE[useMascotColor()].deep;
  // Con disfraz el lienzo es más grande (0.105): las zetas y burbujas se recolocan.
  const canvas = useCostume() ? 'costume' : false;
  const breath = useLoop(loops, 2600);
  const think = useLoop(loops && life === 'think', 2400);
  const tilt = useLoop(loops && life === 'think', 3000);
  const once = useOnce(life === 'shiver' ? 500 : 800, expression);

  if (!loops) return <Mascot expression={expression} size={size} />;

  const breathe = breath.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 1.03, 1],
  });
  const squeeze = breath.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.97, 1] });
  const at = [0, 0.15, 0.45, 0.7, 0.85, 1];
  const move =
    life === 'hop'
      ? [
          {
            translateY: once.interpolate({
              inputRange: at,
              outputRange: [0, 3, -size * 0.22, 0, -4, 0],
            }),
          },
          { scaleX: once.interpolate({ inputRange: at, outputRange: [1, 1.1, 0.93, 1.07, 1, 1] }) },
          {
            scaleY: once.interpolate({ inputRange: at, outputRange: [1, 0.88, 1.08, 0.93, 1, 1] }),
          },
        ]
      : [
          {
            translateX:
              life === 'shiver'
                ? once.interpolate({
                    inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1],
                    outputRange: [0, -4, 4, -3, 3, 0],
                  })
                : 0,
          },
          { scaleX: breathe },
          { scaleY: squeeze },
        ];
  const transform =
    life === 'think'
      ? [
          ...move,
          {
            rotate: tilt.interpolate({
              inputRange: [0, 0.5, 1],
              outputRange: ['0deg', '-5deg', '0deg'],
              easing: Easing.inOut(Easing.sin),
            }),
          },
        ]
      : move;

  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={{ width: size, height: size, transformOrigin: '50% 100%', transform }}>
        <Mascot expression={expression} size={size} extras={life !== 'sleep' && life !== 'think'} />
      </Animated.View>
      {life === 'sleep' && ZS.map((z, i) => <Zed key={i} {...z} size={size} canvas={canvas} />)}
      {life === 'think' &&
        BUBBLES.map((b, i) => {
          const at = mascotPoint(b.x, b.y, canvas);
          const r = (b.r / 200) * size * 1.2;
          const from = 0.1 + i * 0.08;
          const scale = think.interpolate({
            inputRange: [0, from, from + 0.15, 0.8, 0.95, 1],
            outputRange: [0, 0, 1, 1, 0, 0],
          });
          return (
            <Animated.View
              key={i}
              style={{
                position: 'absolute',
                left: at.x * size - r,
                top: at.y * size - r,
                width: r * 2,
                height: r * 2,
                borderRadius: r,
                backgroundColor: '#FFFFFF',
                borderWidth: 2,
                borderColor: deep,
                transform: [{ scale }],
              }}
            />
          );
        })}
    </View>
  );
}

function Zed({
  x,
  y,
  k,
  delay,
  size,
  canvas,
}: {
  canvas: CanvasExtra;
  x: number;
  y: number;
  k: number;
  delay: number;
  size: number;
}) {
  const t = useLoop(true, 2400, delay);
  const at = mascotPoint(x, y, canvas);
  const w = size * k;
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: at.x * size,
        top: at.y * size - w,
        width: w,
        height: w,
        opacity: t.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
        transform: [
          { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, size * 0.18] }) },
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.4] }) },
          { scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.2] }) },
        ],
      }}
    >
      <Svg width={w} height={w} viewBox="-2 -2 14 16">
        <Path
          d="M0 0 L10 0 L0 12 L10 12"
          stroke="#6B7671"
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </Svg>
    </Animated.View>
  );
}
