import Ionicons from '@expo/vector-icons/Ionicons';
import { Animated, StyleSheet, Text, View } from 'react-native';

import { CHIMNEY_TOP, mascotPoint } from '@/domain/mascot';

import { useCostume } from './costume';
import { Mascot } from './Mascot';
import { spring, useLoop, useLoops, useOnce } from './motion';
import { colors } from './theme';
import { useEffect, useState } from 'react';

/** Las bocanadas de humo: cuántas y cada cuánto sale una. */
const PUFFS = 3;
const PUFF_MS = 1600;

/**
 * Indicador de espera de Hogarín (0.76, lienzo 14.2): en vez de la rueda del sistema, sale humo
 * de la chimenea mientras se espera. Con `done`, el humo para, salta un ✓ y Hogarín da un brinco.
 * Sin bucles con «Quitar animaciones» o con el ahorro de batería: Hogarín quieto y el texto.
 */
export function ChimneyLoader({
  label = 'Cargando',
  size = 56,
  done = false,
  showLabel = false,
}: {
  /** Lo que lee TalkBack (y se ve debajo con `showLabel`). */
  label?: string;
  size?: number;
  done?: boolean;
  showLabel?: boolean;
}) {
  const loops = useLoops();
  const hop = useOnce(700, done);
  const [check] = useState(() => new Animated.Value(done ? 1 : 0));
  useEffect(() => {
    if (!done) {
      check.setValue(0);
      return;
    }
    spring(check, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 14 }).start();
  }, [done, check]);
  const at = [0, 0.2, 0.5, 0.75, 1];
  const jump = done
    ? [
        {
          translateY: hop.interpolate({ inputRange: at, outputRange: [0, 2, -size * 0.2, 0, 0] }),
        },
        { scaleX: hop.interpolate({ inputRange: at, outputRange: [1, 1.12, 0.94, 1.06, 1] }) },
        { scaleY: hop.interpolate({ inputRange: at, outputRange: [1, 0.86, 1.08, 0.95, 1] }) },
      ]
    : [];
  const badge = Math.round(size * 0.42);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={done ? 'Hecho' : label}
      accessibilityState={{ busy: !done }}
      style={styles.wrap}
    >
      <View style={{ width: size, height: size }}>
        <Animated.View
          style={{ width: size, height: size, transformOrigin: '50% 100%', transform: jump }}
        >
          <Mascot expression={done ? 'celebrate' : 'happy'} size={size} extras={false} />
        </Animated.View>
        {loops &&
          !done &&
          Array.from({ length: PUFFS }, (_, i) => (
            <Puff key={i} size={size} delay={(i * PUFF_MS) / PUFFS} />
          ))}
        {done && (
          <Animated.View
            style={[
              styles.badge,
              {
                width: badge,
                height: badge,
                borderRadius: badge / 2,
                right: -badge * 0.3,
                top: -badge * 0.2,
                transform: [{ scale: check }],
              },
            ]}
          >
            <Ionicons name="checkmark" size={badge * 0.7} color={colors.surface} />
          </Animated.View>
        )}
      </View>
      {showLabel && <Text style={styles.label}>{done ? 'Hecho' : `${label}…`}</Text>}
    </View>
  );
}

function Puff({ size, delay }: { size: number; delay: number }) {
  const t = useLoop(true, PUFF_MS, delay);
  const from = mascotPoint(CHIMNEY_TOP.x, CHIMNEY_TOP.y, useCostume() ? 'costume' : false);
  const d = Math.max(8, size * 0.16);
  return (
    <Animated.View
      style={[
        styles.puff,
        {
          left: from.x * size - d / 2,
          top: from.y * size - d / 2,
          width: d,
          height: d,
          borderRadius: d / 2,
          opacity: t.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] }),
          transform: [
            { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, size * 0.14] }) },
            { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.5] }) },
            { scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.5] }) },
          ],
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', gap: 8, paddingTop: 12 },
  puff: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#5B6661',
  },
  badge: {
    position: 'absolute',
    backgroundColor: colors.primary,
    borderWidth: 3,
    borderColor: colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 14, color: colors.inkMuted, textAlign: 'center' },
});
