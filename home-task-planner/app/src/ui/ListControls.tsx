import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { colors, spacing } from './theme';

export type PersonOption = { value: string; label: string };

/**
 * Filtros encima de Hoy (0.59, como en la propuesta aprobada): píldoras a la vista en lugar de
 * desplegables. De quién se ven (Para mí, Todas y cada persona), «Urgentes» (solo lo vencido) y,
 * al final, el orden, que sigue abriendo su hoja. Se desplaza de lado si no cabe.
 */
export function ListControls({
  people,
  person,
  onPerson,
  urgent,
  onUrgent,
  sort,
  onSort,
}: {
  /** Opciones de persona; null en un hogar de una persona (no hay a quién filtrar). */
  people: PersonOption[] | null;
  person: string;
  onPerson: (value: string) => void;
  urgent: boolean;
  onUrgent: () => void;
  sort: string;
  onSort: () => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityRole="toolbar"
    >
      {people?.map((p) => (
        <Pill
          key={p.value}
          text={p.label}
          a11y={`Ver: ${p.label}`}
          selected={p.value === person}
          onPress={() => onPerson(p.value)}
        />
      ))}
      <Pill
        icon="flash-outline"
        text="Urgentes"
        a11y="Solo lo urgente"
        selected={urgent}
        onPress={onUrgent}
      />
      <Pill
        icon="swap-vertical"
        text={sort === 'Estado' ? 'Orden' : sort}
        a11y={`Orden: ${sort}. Cambiar`}
        selected={false}
        chevron
        onPress={onSort}
      />
    </ScrollView>
  );
}

function Pill({
  icon,
  text,
  a11y,
  selected,
  chevron,
  onPress,
}: {
  icon?: 'flash-outline' | 'swap-vertical';
  text: string;
  a11y: string;
  selected: boolean;
  chevron?: boolean;
  onPress: () => void;
}) {
  const color = selected ? colors.background : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={chevron ? undefined : { selected }}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.pill,
        selected && styles.pillSelected,
        pressed && { opacity: 0.75 },
      ]}
    >
      {icon && <Ionicons name={icon} size={15} color={color} />}
      <Text style={[styles.text, { color }]} numberOfLines={1}>
        {text}
      </Text>
      {chevron && <Ionicons name="chevron-down" size={13} color={color} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm, paddingRight: spacing.sm },
  pill: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pillSelected: { backgroundColor: colors.ink, borderColor: colors.ink },
  text: { fontSize: 13.5, fontWeight: '600' },
});
