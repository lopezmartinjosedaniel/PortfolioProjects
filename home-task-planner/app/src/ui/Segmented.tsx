import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from './theme';

export type SegmentOption<T extends string> = { value: T; label: string };

/**
 * Botón segmentado (0.60, Material 3): dos o tres opciones excluyentes en una sola fila, con
 * la elegida marcada. `value` puede no coincidir con ninguna (p. ej. una persona elegida en la
 * hoja «Ver»): entonces ninguna sale marcada.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: SegmentOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  /** Para lectores de pantalla: qué se elige. */
  label: string;
}) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o, i) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={o.label}
            onPress={() => onChange(o.value)}
            style={({ pressed }) => [
              styles.segment,
              i > 0 && styles.divider,
              selected && styles.selected,
              pressed && { opacity: 0.75 },
            ]}
          >
            {selected && <Ionicons name="checkmark" size={15} color={colors.primaryDark} />}
            <Text
              numberOfLines={1}
              style={[styles.text, selected && { color: colors.primaryDark }]}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    overflow: 'hidden',
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  divider: { borderLeftWidth: 1, borderLeftColor: colors.border },
  selected: { backgroundColor: colors.primarySoft },
  text: { fontSize: 14, fontWeight: '600', color: colors.ink },
});
