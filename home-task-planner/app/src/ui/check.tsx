import { Animated } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors } from './theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const TICK = 'M5 11.5 L9 15.5 L17 6.5';
const TICK_LENGTH = 18;

/** Los momentos del aplastar y estirar al marcar (0.75): ancho y alto a cada paso de 0 a 1. */
export const SQUASH = {
  inputRange: [0, 0.3, 0.6, 1],
  scaleX: [1, 1.25, 0.9, 1],
  scaleY: [1, 0.75, 1.12, 1],
};

/** El círculo (o cuadro) que se aplasta y rebota como Hogarín al marcarlo (0.75; pasos, 0.76). */
export function squashScale(squash: Animated.Value) {
  return {
    scaleX: squash.interpolate({ inputRange: SQUASH.inputRange, outputRange: SQUASH.scaleX }),
    scaleY: squash.interpolate({ inputRange: SQUASH.inputRange, outputRange: SQUASH.scaleY }),
  };
}

/** El ✓ que se dibuja de un trazo (`progress` de 0 a 1; sin el motor nativo). */
export function Tick({ progress, size = 22 }: { progress: Animated.Value; size?: number }) {
  const offset = progress.interpolate({ inputRange: [0, 1], outputRange: [TICK_LENGTH, 0] });
  return (
    <Svg width={size} height={size} viewBox="0 0 22 22">
      <AnimatedPath
        d={TICK}
        stroke={colors.surface}
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        strokeDasharray={TICK_LENGTH}
        strokeDashoffset={offset}
      />
    </Svg>
  );
}

/**
 * ¿Se acaba de terminar el último paso? (0.76): solo al pasar de «faltan» a «todos», no al abrir
 * una tarea que ya tenía todos marcados.
 */
export function justFinished(prevDone: number | null, done: number, total: number): boolean {
  return prevDone !== null && prevDone < total && done === total && total > 0;
}
