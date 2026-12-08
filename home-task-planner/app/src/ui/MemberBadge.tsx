import { StyleSheet, Text, View } from 'react-native';

import { colors } from './theme';

/** Una persona, «Ambos» (conjunta) o «Hogar» (pendiente del hogar, para quien pueda). */
export type Assignee = { name: string; color: string } | 'joint' | 'household';

/** Inicial de una persona en un círculo de su color, o «Ambos» en las conjuntas. */
export function MemberBadge({ who, size = 26 }: { who: Assignee; size?: number }) {
  if (who === 'household') {
    return (
      <View
        accessibilityLabel="Pendiente del hogar, para quien pueda"
        style={[styles.pill, styles.household, { height: size }]}
      >
        <Text style={styles.pillText}>Hogar</Text>
      </View>
    );
  }
  if (who === 'joint') {
    return (
      <View accessibilityLabel="Juntos" style={[styles.pill, { height: size }]}>
        <Text style={styles.pillText}>Ambos</Text>
      </View>
    );
  }
  return (
    <View
      accessibilityLabel={`Le toca a ${who.name}`}
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: who.color },
      ]}
    >
      <Text style={[styles.initial, { fontSize: size * 0.46 }]}>
        {who.name.trim().charAt(0).toUpperCase() || '?'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  initial: { color: colors.onAccent, fontWeight: '700' },
  household: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.inkMuted },
  pill: {
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: colors.track,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: { fontSize: 11, fontWeight: '700', color: colors.ink },
});
