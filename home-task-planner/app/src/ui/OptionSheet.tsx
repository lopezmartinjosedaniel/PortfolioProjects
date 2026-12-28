import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from './BottomSheet';
import { colors, radius, spacing } from './theme';

export type SheetOption<T extends string> = { value: T; label: string; hint?: string };

/** Hoja para elegir una opción (orden y persona de Hoy, 0.35). */
export function OptionSheet<T extends string>({
  visible,
  title,
  options,
  value,
  onPick,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: SheetOption<T>[];
  value: T;
  onPick: (value: T) => void;
  onClose: () => void;
}) {
  return (
    <BottomSheet visible={visible} onClose={onClose} style={styles.sheet}>
      <Text style={styles.kicker} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        {title}
      </Text>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onPick(o.value)}
            style={[styles.option, selected && styles.optionOn]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, selected && { color: colors.primaryDark }]}>
                {o.label}
              </Text>
              {o.hint && <Text style={styles.hint}>{o.hint}</Text>}
            </View>
            {selected && <Ionicons name="checkmark" size={22} color={colors.primaryDark} />}
          </Pressable>
        );
      })}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: {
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
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  optionOn: { backgroundColor: colors.primarySoft },
  label: { fontSize: 16, fontWeight: '600', color: colors.ink },
  hint: { fontSize: 13, color: colors.textSecondary },
});
