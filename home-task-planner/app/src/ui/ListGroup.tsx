import Ionicons from '@expo/vector-icons/Ionicons';
import { Children, isValidElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, fitLines } from './theme';

/**
 * Lista agrupada estilo Ajustes (0.61, segunda ronda de UX): un título pequeño y filas de
 * 48–56 px con separadores, en una sola tarjeta. Hogar y el detalle de una tarea.
 */
export function ListGroup({ title, children }: { title?: string; children: ReactNode }) {
  const rows = Children.toArray(children).filter(isValidElement);
  if (rows.length === 0) return null;
  return (
    <View style={{ gap: spacing.sm }}>
      {title && (
        <Text style={styles.kicker} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
          {title}
        </Text>
      )}
      <View style={styles.card}>
        {rows.map((row, i) => (
          <View key={i} style={i > 0 && styles.divider}>
            {row}
          </View>
        ))}
      </View>
    </View>
  );
}

/** Fila tocable: etiqueta, valor opcional a la derecha y flecha. `accent`: acción (verde). */
export function ListRow({
  label,
  value,
  onPress,
  accent,
  danger,
  icon,
  badge,
  hint,
}: {
  label: string;
  value?: string;
  /** Aviso corto de algo pendiente («2 sin coste»), en una píldora antes del valor (0.106). */
  badge?: string | null;
  /** Lo que lee el lector de pantalla además de la etiqueta. */
  hint?: string;
  onPress: () => void;
  accent?: boolean;
  /** Acción que borra algo (0.66): en el color de peligro. */
  danger?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[label, badge, value].filter(Boolean).join(', ')}
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
    >
      {icon && <Ionicons name={icon} size={20} color={accent ? colors.primary : colors.ink} />}
      <Text
        style={[styles.label, accent && styles.accent, danger && { color: colors.danger }]}
        numberOfLines={fitLines(1)}
      >
        {label}
      </Text>
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText} numberOfLines={1}>
            {badge}
          </Text>
        </View>
      ) : null}
      {value !== undefined && (
        <Text style={styles.value} numberOfLines={fitLines(1)}>
          {value}
        </Text>
      )}
      {!accent && <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.textSecondary,
  },
  card: { backgroundColor: colors.surface, borderRadius: radius.xl, overflow: 'hidden' },
  divider: { borderTopWidth: 1, borderTopColor: colors.divider },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
  },
  label: { flex: 1, fontSize: 15, color: colors.ink },
  accent: { fontWeight: '700', color: colors.primary },
  value: { maxWidth: '50%', fontSize: 14, color: colors.textSecondary },
  badge: {
    backgroundColor: colors.warningSoft,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: { fontSize: 12, fontWeight: '800', color: colors.warningText },
});
