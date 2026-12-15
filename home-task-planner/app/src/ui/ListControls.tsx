import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from './theme';

/**
 * Fila de chips encima de las tareas de Hoy (0.35): de quién se ven y cómo se ordenan.
 * Cada chip dice cómo está la lista; al tocarlo se elige en una hoja.
 */
export function ListControls({
  person,
  sort,
  onPerson,
  onSort,
}: {
  /** Texto del filtro de persona («Para mí», «Todas», «Ana»); null si no hay a quién filtrar. */
  person: string | null;
  sort: string;
  onPerson: () => void;
  onSort: () => void;
}) {
  return (
    <View style={styles.row}>
      {person !== null && (
        <ControlChip
          icon="person-outline"
          text={person}
          a11y={`Mostrar: ${person}. Cambiar`}
          active={person !== 'Para mí'}
          onPress={onPerson}
        />
      )}
      <ControlChip
        icon="swap-vertical"
        text={`Orden: ${sort}`}
        a11y={`Orden: ${sort}. Cambiar`}
        active={sort !== 'Estado'}
        onPress={onSort}
      />
    </View>
  );
}

function ControlChip({
  icon,
  text,
  a11y,
  active,
  onPress,
}: {
  icon: 'person-outline' | 'swap-vertical';
  text: string;
  a11y: string;
  active: boolean;
  onPress: () => void;
}) {
  const color = active ? colors.primaryDark : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.chip,
        active && styles.chipActive,
        pressed && { opacity: 0.75 },
      ]}
    >
      <Ionicons name={icon} size={16} color={color} />
      <Text style={[styles.text, { color }]} numberOfLines={1}>
        {text}
      </Text>
      <Ionicons name="chevron-down" size={14} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    maxWidth: '100%',
  },
  chipActive: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  text: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
});
