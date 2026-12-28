import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { colors, spacing } from './theme';

/** `count` null: sin recuento (modo calma, 0.99). */
export type SectionChip = { key: string; title: string; count: number | null; danger?: boolean };

/**
 * Las secciones plegadas de Hoy en una sola fila de chips (0.77, DE4): «! Vencidas 3 · Para hoy
 * 4 · Aplazadas 7». Tocar un chip la despliega en su sitio. Si no hay ninguna plegada, no ocupa.
 */
export function SectionChips({
  sections,
  onOpen,
}: {
  sections: SectionChip[];
  onOpen: (key: string) => void;
}) {
  if (sections.length === 0) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityLabel="Secciones plegadas"
    >
      {sections.map((s) => (
        <Pressable
          key={s.key}
          accessibilityRole="button"
          accessibilityState={{ expanded: false }}
          accessibilityLabel={s.count === null ? s.title : `${s.title}, ${s.count}`}
          accessibilityHint="Mostrar"
          onPress={() => onOpen(s.key)}
          hitSlop={{ top: 8, bottom: 8 }}
          style={({ pressed }) => [styles.chip, pressed && { opacity: 0.8 }]}
        >
          {s.danger && <Ionicons name="alert-circle" size={15} color={colors.danger} />}
          <Text style={[styles.text, s.danger && { color: colors.danger }]}>
            {s.title}
            {s.count === null ? '' : ` ${s.count}`}
          </Text>
          <Ionicons
            name="chevron-down"
            size={14}
            color={s.danger ? colors.danger : colors.textSecondary}
          />
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.sm, paddingVertical: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  text: { fontSize: 13, fontWeight: '700', color: colors.ink },
});
