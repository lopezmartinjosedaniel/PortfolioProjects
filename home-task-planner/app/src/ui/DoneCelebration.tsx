import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import { spring, timing } from './motion';

import { formatDuration } from '@/domain/monthly';

import { celebrateAllDone } from './celebrations';
import { Button } from './components';
import { Mascot, type MascotProp } from './Mascot';
import { colors, fonts, radius, spacing, heading } from './theme';

/**
 * «¡Todo hecho por hoy!» (0.29): sale en Hoy cuando ya no te queda nada y hoy se ha hecho algo.
 * Entra con un pequeño salto y, desde la 0.75 (lienzo 13.2), Hogarín salta dentro (se aplasta,
 * se estira y vuelve a caer) mientras salen los cañones de confeti.
 */
export function DoneCelebration({
  count,
  minutes,
  streak,
  mascot,
  prop = null,
  onAchievements,
}: {
  /** Tareas hechas hoy en el hogar. */
  count: number;
  minutes: number;
  /** Días seguidos al día, contando hoy. */
  streak: number;
  mascot: boolean;
  /** Objeto de la última tarea hecha (0.74): escoba, regadera… */
  prop?: MascotProp | null;
  onAchievements: () => void;
}) {
  const [scale] = useState(() => new Animated.Value(0.75));
  const [jump] = useState(() => new Animated.Value(0));
  useEffect(() => {
    spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 14,
      bounciness: 14,
    }).start();
    timing(jump, {
      toValue: 1,
      duration: 900,
      delay: 150,
      easing: Easing.linear,
      useNativeDriver: true,
    }).start();
    // Si acabas de marcar lo último, sale la fiesta de confeti (0.41).
    celebrateAllDone();
  }, [scale, jump]);
  const at = [0, 0.15, 0.45, 0.7, 0.85, 1];
  const hop = {
    transformOrigin: '50% 100%',
    transform: [
      { translateY: jump.interpolate({ inputRange: at, outputRange: [0, 4, -26, 0, -6, 0] }) },
      { scaleX: jump.interpolate({ inputRange: at, outputRange: [1, 1.08, 0.95, 1.06, 1, 1] }) },
      { scaleY: jump.interpolate({ inputRange: at, outputRange: [1, 0.9, 1.06, 0.94, 1, 1] }) },
    ],
  };

  return (
    <Animated.View style={[styles.card, { transform: [{ scale }] }]}>
      {mascot && (
        <Animated.View style={hop}>
          <Mascot expression="celebrate" size={112} prop={prop} />
        </Animated.View>
      )}
      <Text accessibilityRole="header" style={styles.title}>
        ¡Todo hecho por hoy!
      </Text>
      <Text style={styles.body}>
        Hoy: {count} {count === 1 ? 'tarea' : 'tareas'}
        {minutes > 0 ? `, ${formatDuration(minutes)}` : ''}.
      </Text>
      {streak >= 2 && (
        <Text style={styles.streak} accessibilityLabel={`${streak} días seguidos al día`}>
          🔥 {streak} días seguidos al día
        </Text>
      )}
      <View style={{ alignSelf: 'stretch' }}>
        <Button label="Ver los logros" variant="secondary" onPress={onAchievements} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.primarySoft,
    // Con contorno, como Hogarín (0.75).
    borderWidth: 3,
    borderColor: colors.primaryDark,
    borderRadius: radius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    fontSize: heading(22),
    fontFamily: fonts.heading,
    color: colors.primaryDark,
    textAlign: 'center',
  },
  body: { fontSize: 15, color: colors.ink, textAlign: 'center' },
  streak: { fontSize: 15, fontWeight: '700', color: colors.ink },
});
