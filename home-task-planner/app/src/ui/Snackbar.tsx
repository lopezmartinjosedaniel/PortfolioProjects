import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from './theme';

/** Aviso inferior con acción (p. ej. «Deshacer»). */
export function Snackbar({
  message,
  action,
  onAction,
}: {
  message: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <View style={styles.bar} accessibilityLiveRegion="polite">
      <Text style={styles.text} numberOfLines={2}>
        {message}
      </Text>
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
    gap: spacing.md,
  },
  text: { flex: 1, color: colors.surface, fontSize: 14 },
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.md },
  actionLabel: { color: colors.onInkAccent, fontWeight: '700', fontSize: 15 },
});
