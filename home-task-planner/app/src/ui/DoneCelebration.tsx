import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

import { spring } from './motion';

import { formatDuration } from '@/domain/monthly';

import { celebrateAllDone } from './celebrations';
import { Button } from './components';
import { Mascot, type MascotProp } from './Mascot';
import { colors, fonts, radius, spacing, heading } from './theme';

/**
 * «¡Todo hecho por hoy!» (0.29): sale en Hoy cuando ya no te queda nada y hoy se ha hecho algo.
 * Entra con un pequeño salto.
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
  const [scale] = useState(() => new Animated.Value(0.85));
  useEffect(() => {
    spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 14,
      bounciness: 12,
    }).start();
    // Si acabas de marcar lo último, llueve confeti (0.41).
    celebrateAllDone();
  }, [scale]);

  return (
    <Animated.View style={[styles.card, { transform: [{ scale }] }]}>
      {mascot && <Mascot expression="celebrate" size={112} prop={prop} />}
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
