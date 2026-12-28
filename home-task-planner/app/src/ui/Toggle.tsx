import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet } from 'react-native';

import { spring, timing } from './motion';
import { colors } from './theme';

const W = 52;
const H = 32;
const BORDER = 2;
const KNOB = 22;
/** Recorrido del botón de un lado al otro. */
const TRAVEL = W - BORDER * 2 - KNOB - 6;

/**
 * Interruptor de Hogarín (0.76, AN18, lienzo 14.3) en lugar del del sistema: con contorno, como
 * la mascota; el botón cruza con un rebote y se estira a medio camino. Se usa como `Switch`.
 */
export function Toggle({
  value,
  onValueChange,
  disabled = false,
  accessibilityLabel,
  importantForAccessibility,
}: {
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  importantForAccessibility?: 'auto' | 'yes' | 'no' | 'no-hide-descendants';
}) {
  const [pos] = useState(() => new Animated.Value(value ? 1 : 0));
  const [stretch] = useState(() => new Animated.Value(1));
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    stretch.setValue(0);
    const run = Animated.parallel([
      spring(pos, { toValue: value ? 1 : 0, useNativeDriver: true, speed: 18, bounciness: 12 }),
      timing(stretch, {
        toValue: 1,
        duration: 320,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]);
    run.start();
    return () => run.stop();
  }, [value, pos, stretch]);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled }}
      importantForAccessibility={importantForAccessibility}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      hitSlop={8}
      style={[styles.track, value ? styles.on : styles.off, disabled && { opacity: 0.5 }]}
    >
      <Animated.View
        style={[
          styles.knob,
          value ? styles.knobOn : styles.knobOff,
          {
            transform: [
              { translateX: pos.interpolate({ inputRange: [0, 1], outputRange: [0, TRAVEL] }) },
              {
                scaleX: stretch.interpolate({
                  inputRange: [0, 0.35, 0.7, 1],
                  outputRange: [1, 1.3, 0.92, 1],
                }),
              },
              {
                scaleY: stretch.interpolate({
                  inputRange: [0, 0.35, 0.7, 1],
                  outputRange: [1, 0.82, 1.06, 1],
                }),
              },
            ],
          },
        ]}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: W,
    height: H,
    borderRadius: H / 2,
    borderWidth: BORDER,
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  on: { backgroundColor: colors.primary, borderColor: colors.primaryDark },
  off: { backgroundColor: colors.track, borderColor: colors.control },
  knob: {
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: colors.surface,
    borderWidth: BORDER,
  },
  knobOn: { borderColor: colors.primaryDark },
  knobOff: { borderColor: colors.control },
});
