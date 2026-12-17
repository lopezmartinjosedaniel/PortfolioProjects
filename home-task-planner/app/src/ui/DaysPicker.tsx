import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DAY_SHORT, toggleDay, type DaysMask } from '@/domain/time';

import { colors } from './theme';

/** Fila de días de la semana (L…D) que se activan y desactivan. */
export function DaysPicker({
  value,
  onChange,
  label = 'Día',
}: {
  value: DaysMask;
  onChange: (mask: DaysMask) => void;
  label?: string;
}) {
  return (
    <View style={styles.days}>
      {DAY_SHORT.map((d, i) => {
        const on = (value & (1 << i)) !== 0;
        return (
          <Pressable
            key={d}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${label} ${d}`}
            onPress={() => onChange(toggleDay(value, i))}
            style={[styles.day, on ? styles.dayOn : styles.dayOff]}
          >
            <Text style={[styles.dayLabel, on && { color: colors.surface }]}>{d}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  dayOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  dayOff: { backgroundColor: colors.surface, borderColor: colors.border },
  dayLabel: { fontSize: 14, fontWeight: '700', color: colors.ink },
});
