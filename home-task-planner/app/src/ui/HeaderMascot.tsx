import { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Easing } from 'react-native';

import { powerSaveMode } from '@/lib/androidExtras';

import { useDoneTick } from './celebrations';
import { Mascot, type Expression } from './Mascot';
import { timing, useReduceMotion } from './motion';

/** Lo que dura el guiño tras marcar una tarea. */
export const WINK_MS = 1200;

/** ¿Respira? Solo con animaciones y sin ahorro de batería. */
export function breathes(reduce: boolean, powerSave: boolean): boolean {
  return !reduce && !powerSave;
}

/** El ahorro de batería, revisado cada vez que se vuelve a la app. */
function usePowerSave(): boolean {
  const [on, setOn] = useState(powerSaveMode);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setOn(powerSaveMode());
    });
    return () => sub.remove();
  }, []);
  return on;
}

/**
 * Hogarín en la cabecera de Hoy (0.75, lienzo 13.3): al marcar una tarea guiña y da un salto
 * en su sitio; en reposo «respira» muy despacio. No respira con «Quitar animaciones» ni con el
 * ahorro de batería.
 */
export function HeaderMascot({ size, expression }: { size: number; expression: Expression }) {
  const tick = useDoneTick();
  const reduce = useReduceMotion();
  const powerSave = usePowerSave();
  const [hop] = useState(() => new Animated.Value(1));
  const [breath] = useState(() => new Animated.Value(0));
  const [wink, setWink] = useState(false);
  const first = useRef(tick);

  useEffect(() => {
    if (tick === first.current) return;
    setWink(true);
    const done = setTimeout(() => setWink(false), WINK_MS);
    hop.setValue(0);
    timing(hop, {
      toValue: 1,
      duration: 700,
      easing: Easing.linear,
      useNativeDriver: true,
    }).start();
    return () => clearTimeout(done);
  }, [tick, hop]);

  const idle = breathes(reduce, powerSave);
  useEffect(() => {
    if (!idle) {
      breath.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, {
          toValue: 1,
          duration: 1300,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(breath, {
          toValue: 0,
          duration: 1300,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [idle, breath]);

  const at = [0, 0.2, 0.5, 0.75, 1];
  const style = {
    width: size,
    height: size,
    transformOrigin: '50% 100%',
    transform: [
      { translateY: hop.interpolate({ inputRange: at, outputRange: [0, 2, -14, 0, 0] }) },
      {
        scaleX: Animated.multiply(
          hop.interpolate({ inputRange: at, outputRange: [1, 1.12, 0.94, 1.06, 1] }),
          breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }),
        ),
      },
      {
        scaleY: Animated.multiply(
          hop.interpolate({ inputRange: at, outputRange: [1, 0.86, 1.08, 0.95, 1] }),
          breath.interpolate({ inputRange: [0, 1], outputRange: [1, 0.97] }),
        ),
      },
    ],
  };
  return (
    <Animated.View style={style}>
      <Mascot size={size} expression={wink && expression === 'happy' ? 'wink' : expression} />
    </Animated.View>
  );
}
