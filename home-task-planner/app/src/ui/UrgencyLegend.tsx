import { StyleSheet, Text, View } from 'react-native';

import { URGENCY_LEGEND } from '@/domain/urgency';

import { URGENCY_COLORS } from './components';
import { colors, spacing } from './theme';

/** Los cuatro colores de la barra de urgencia, con lo que significa cada uno (0.49). */
export function UrgencyLegend() {
  return (
    <View style={{ gap: spacing.xs }}>
      {URGENCY_LEGEND.map((l) => (
        <View key={l.level} style={styles.row}>
          <View style={[styles.bar, { backgroundColor: URGENCY_COLORS[l.level] }]} />
          <Text style={styles.label}>{l.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  bar: { width: 28, height: 8, borderRadius: 4 },
  label: { flex: 1, fontSize: 13, lineHeight: 18, color: colors.ink },
});
