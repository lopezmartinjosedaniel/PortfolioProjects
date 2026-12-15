import Ionicons from '@expo/vector-icons/Ionicons';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { TODAY_SORTS, type TodaySort } from '@/db/todaySort';

import { colors, radius, spacing } from './theme';

/** Hoja para elegir cómo ordenar Hoy (0.29: antes era una fila de chips). */
export function SortSheet({
  visible,
  value,
  onPick,
  onClose,
}: {
  visible: boolean;
  value: TodaySort;
  onPick: (sort: TodaySort) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Cerrar" />
      <View style={styles.sheet}>
        <Text style={styles.kicker}>Ordenar Hoy por</Text>
        {TODAY_SORTS.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => onPick(o.value)}
              style={[styles.option, selected && styles.optionOn]}
            >
              <Text style={[styles.label, selected && { color: colors.primaryDark }]}>
                {o.label}
              </Text>
              {selected && <Ionicons name="checkmark" size={22} color={colors.primaryDark} />}
            </Pressable>
          );
        })}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(28, 35, 33, 0.45)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  option: {
    minHeight: 52,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  optionOn: { backgroundColor: colors.primarySoft },
  label: { fontSize: 16, fontWeight: '600', color: colors.ink },
});
