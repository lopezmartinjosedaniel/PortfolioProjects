import { StyleSheet, Text, View } from 'react-native';

import { colors } from './theme';

export type Assignee = { name: string; color: string } | 'joint';

/** Inicial de una persona en un círculo de su color, o «Ambos» en las conjuntas. */
export function MemberBadge({ who, size = 26 }: { who: Assignee; size?: number }) {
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
  initial: { color: colors.surface, fontWeight: '700' },
  pill: {
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: colors.track,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: { fontSize: 11, fontWeight: '700', color: colors.ink },
});
