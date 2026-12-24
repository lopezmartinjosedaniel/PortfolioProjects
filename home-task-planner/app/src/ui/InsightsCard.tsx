import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from './theme';

/** Frases de Hogarín sobre un periodo (0.68): en Estadísticas y en los resúmenes. */
export function InsightsCard({ lines }: { lines: string[] }) {
  if (lines.length === 0) return null;
  return (
    <View style={styles.card} accessible accessibilityLabel={`Hogarín: ${lines.join(' ')}`}>
      {lines.map((l) => (
        <Text key={l} style={styles.line}>
          {l}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.heroBg, borderRadius: radius.md, padding: spacing.md, gap: 6 },
  line: { fontSize: 14, lineHeight: 20, color: colors.heroText },
});
