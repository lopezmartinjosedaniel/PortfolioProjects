import { StyleSheet, View } from 'react-native';

import { colors } from './theme';

export type Segment = { key: string; value: number; color: string };

/**
 * Barra horizontal apilada: segmentos proporcionales con 2 px de separación y
 * extremos redondeados. Los valores y nombres van fuera, en texto.
 */
export function StackedBar({ segments, height = 14 }: { segments: Segment[]; height?: number }) {
  const parts = segments.filter((s) => s.value > 0);
  const total = parts.reduce((a, s) => a + s.value, 0);
  if (total === 0) return <View style={[styles.track, { height, borderRadius: height / 2 }]} />;
  return (
    <View style={[styles.row, { height }]}>
      {parts.map((s, i) => (
        <View
          key={s.key}
          style={{
            flex: s.value / total,
            backgroundColor: s.color,
            borderTopLeftRadius: i === 0 ? 4 : 0,
            borderBottomLeftRadius: i === 0 ? 4 : 0,
            borderTopRightRadius: i === parts.length - 1 ? 4 : 0,
            borderBottomRightRadius: i === parts.length - 1 ? 4 : 0,
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 2 },
  track: { backgroundColor: colors.track },
});
