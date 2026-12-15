import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Text as SvgText } from 'react-native-svg';

/** Expresiones de Hogarín (HU14.2). */
export type Expression =
  | 'happy' // contenta: por defecto
  | 'celebrate' // celebrando: todo hecho, un logro
  | 'wink' // animando: guiño
  | 'worried' // preocupada: muchas vencidas
  | 'thinking' // pensativa: ayuda, listas vacías
  | 'surprised' // sorprendida: novedades
  | 'sleepy'; // dormida: vacaciones

export const EXPRESSIONS: Expression[] = [
  'happy',
  'celebrate',
  'wink',
  'worried',
  'thinking',
  'surprised',
  'sleepy',
];

// La casa y la cara tienen colores fijos (los del logo): se ven igual en el tema claro y oscuro.
const BODY = '#2E7D5B';
const FACE = '#FFFFFF';
const PUPIL = '#1C2321';
const CHEEK = '#F29E8E';

/** La casa del logo, con chimenea, en un lienzo de 100 × 100. */
const HOUSE =
  'M50 10 C47.5 10 45.6 11 43.8 12.5 L12.5 38.5 C10 40.6 9 43 9 46.2 L9 84 C9 88.5 11.5 91 16 91 L84 91 C88.5 91 91 88.5 91 84 L91 46.2 C91 43 90 40.6 87.5 38.5 L75 28.2 L75 16 C75 14.4 74.1 13.5 72.5 13.5 L66.5 13.5 C64.9 13.5 64 14.4 64 16 L64 19.1 L56.2 12.5 C54.4 11 52.5 10 50 10 Z';

/** El ✓ del logo como boca. */
const CHECK = 'M40 69 L47.5 76 L60 63';

type Eye = 'open' | 'closed' | 'happy' | 'big' | 'look-up';

function EyeShape({ x, kind }: { x: number; kind: Eye }) {
  const y = 52;
  if (kind === 'closed') {
    return (
      <Path
        d={`M${x - 6} ${y} Q${x} ${y + 4} ${x + 6} ${y}`}
        stroke={FACE}
        strokeWidth={3}
        strokeLinecap="round"
        fill="none"
      />
    );
  }
  if (kind === 'happy') {
    return (
      <Path
        d={`M${x - 6} ${y + 2} Q${x} ${y - 5} ${x + 6} ${y + 2}`}
        stroke={FACE}
        strokeWidth={3.2}
        strokeLinecap="round"
        fill="none"
      />
    );
  }
  const r = kind === 'big' ? 7.5 : 6.2;
  const dx = kind === 'look-up' ? 1.6 : 0;
  const dy = kind === 'look-up' ? -2 : 0.6;
  return (
    <G>
      <Ellipse cx={x} cy={y} rx={r} ry={r + 0.8} fill={FACE} />
      <Circle cx={x + dx} cy={y + dy} r={kind === 'big' ? 3.2 : 3} fill={PUPIL} />
      <Circle cx={x + dx + 1.1} cy={y + dy - 1.2} r={1} fill={FACE} />
    </G>
  );
}

/**
 * Cejas. `tilt` > 0 sube el lado de dentro (preocupada); < 0 lo baja (decidida). `lift` sube las
 * dos y `raiseRight` solo la derecha (pensativa).
 */
function Brows({
  tilt = 0,
  lift = 0,
  raiseRight = 0,
}: {
  tilt?: number;
  lift?: number;
  raiseRight?: number;
}) {
  const base = 40 - lift;
  const brow = (x: number, innerOnRight: boolean, up: number) => {
    const y = base - up;
    const inner = y - tilt;
    const outer = y + tilt * 0.4;
    const [l, r] = innerOnRight ? [outer, inner] : [inner, outer];
    return (
      <Path
        d={`M${x - 6} ${l} Q${x} ${Math.min(l, r) - 2.5} ${x + 6} ${r}`}
        stroke={FACE}
        strokeWidth={2.8}
        strokeLinecap="round"
        fill="none"
      />
    );
  };
  return (
    <G>
      {brow(37, true, 0)}
      {brow(63, false, raiseRight)}
    </G>
  );
}

function Face({ expression, blink }: { expression: Expression; blink: boolean }) {
  const eye = (kind: Eye): Eye =>
    blink && kind !== 'happy' && kind !== 'closed' ? 'closed' : kind;
  switch (expression) {
    case 'celebrate':
      return (
        <G>
          <Brows lift={3} />
          <EyeShape x={37} kind="happy" />
          <EyeShape x={63} kind="happy" />
          <Path d="M36 62 Q50 82 64 62 Z" fill={PUPIL} stroke={FACE} strokeWidth={2.5} />
          <Path d="M43 70 Q50 75 57 70" stroke={CHEEK} strokeWidth={3} strokeLinecap="round" />
          <Circle cx={26} cy={62} r={3.5} fill={CHEEK} opacity={0.8} />
          <Circle cx={74} cy={62} r={3.5} fill={CHEEK} opacity={0.8} />
        </G>
      );
    case 'wink':
      return (
        <G>
          <Brows lift={1} raiseRight={1.5} />
          <EyeShape x={37} kind={eye('open')} />
          <EyeShape x={63} kind="happy" />
          <Mouth />
        </G>
      );
    case 'worried':
      return (
        <G>
          <Brows tilt={4} lift={1} />
          <EyeShape x={37} kind={eye('open')} />
          <EyeShape x={63} kind={eye('open')} />
          <Path
            d="M40 70 Q45 66.5 50 70 Q55 73.5 60 70"
            stroke={FACE}
            strokeWidth={3}
            strokeLinecap="round"
            fill="none"
          />
        </G>
      );
    case 'thinking':
      return (
        <G>
          <Brows raiseRight={5} />
          <EyeShape x={37} kind={eye('look-up')} />
          <EyeShape x={63} kind={eye('look-up')} />
          <Path d="M44 70 L58 68" stroke={FACE} strokeWidth={3} strokeLinecap="round" />
        </G>
      );
    case 'surprised':
      return (
        <G>
          <Brows lift={5} />
          <EyeShape x={37} kind={eye('big')} />
          <EyeShape x={63} kind={eye('big')} />
          <Ellipse cx={50} cy={70} rx={5} ry={6} fill={PUPIL} stroke={FACE} strokeWidth={2.5} />
        </G>
      );
    case 'sleepy':
      return (
        <G>
          <Brows lift={-1} />
          <EyeShape x={37} kind="closed" />
          <EyeShape x={63} kind="closed" />
          <Path d="M46 70 Q50 72 54 70" stroke={FACE} strokeWidth={3} strokeLinecap="round" />
          <SvgText x={79} y={22} fill={BODY} fontSize={12} fontWeight="700">
            z
          </SvgText>
          <SvgText x={88} y={12} fill={BODY} fontSize={9} fontWeight="700">
            z
          </SvgText>
        </G>
      );
    case 'happy':
    default:
      return (
        <G>
          <Brows />
          <EyeShape x={37} kind={eye('open')} />
          <EyeShape x={63} kind={eye('open')} />
          <Mouth />
        </G>
      );
  }
}

function Mouth() {
  return (
    <Path
      d={CHECK}
      stroke={FACE}
      strokeWidth={5}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  );
}

/**
 * Hogarín, la mascota (HU14.2): la casa del logo con ojos, cejas y el ✓ como boca. Parpadea de
 * vez en cuando. Es decorativa: el texto de al lado dice lo importante.
 */
export function Mascot({
  expression = 'happy',
  size = 72,
  blinks = true,
}: {
  expression?: Expression;
  size?: number;
  /** Parpadeo (desactivar en pruebas o cuando hay muchas en pantalla). */
  blinks?: boolean;
}) {
  const [blink, setBlink] = useState(false);
  useEffect(() => {
    if (!blinks) return;
    let close: ReturnType<typeof setTimeout> | null = null;
    const timer = setInterval(
      () => {
        setBlink(true);
        close = setTimeout(() => setBlink(false), 140);
      },
      3800 + Math.round(Math.random() * 1500),
    );
    return () => {
      clearInterval(timer);
      if (close) clearTimeout(close);
    };
  }, [blinks]);

  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Path d={HOUSE} fill={BODY} />
        <Face expression={expression} blink={blink} />
      </Svg>
    </View>
  );
}
