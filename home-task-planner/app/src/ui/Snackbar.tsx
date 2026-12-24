import { useEffect } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, fitLines } from './theme';

/** Aviso inferior con acción (p. ej. «Deshacer»). */
export function Snackbar({
  message,
  action,
  onAction,
  secondary,
}: {
  message: string;
  action: string;
  onAction: () => void;
  /** Segunda acción, más discreta (p. ej. «Cambiar» quién la hizo). */
  secondary?: { label: string; onPress: () => void };
}) {
  // TalkBack (0.67, WCAG 4.1.3): un aviso recién aparecido no siempre se lee solo; se anuncia
  // con su acción (««Fregar» hecha. Deshacer disponible»).
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${message}. ${action} disponible`);
  }, [message, action]);
  return (
    <View style={styles.bar} accessibilityLiveRegion="polite">
      <Text style={styles.text} numberOfLines={fitLines(2)}>
        {message}
      </Text>
      {secondary && (
        <Pressable
          accessibilityRole="button"
          onPress={secondary.onPress}
          hitSlop={8}
          style={styles.action}
        >
          <Text style={styles.secondaryLabel}>{secondary.label}</Text>
        </Pressable>
      )}
      <Pressable accessibilityRole="button" onPress={onAction} hitSlop={8} style={styles.action}>
        <Text style={styles.actionLabel}>{action}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.lg,
    backgroundColor: colors.ink,
    borderRadius: radius.md,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  text: { flex: 1, color: colors.surface, fontSize: 14 },
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.md },
  secondaryLabel: { color: colors.onInkMuted, fontWeight: '700', fontSize: 15 },
  actionLabel: { color: colors.onInkAccent, fontWeight: '700', fontSize: 15 },
});
