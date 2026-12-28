import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, Text } from 'react-native';

import { spring } from './motion';

import { colors, radius, spacing, fitLines } from './theme';

/** Aviso inferior con acción (p. ej. «Deshacer»). Sube con un pequeño rebote (0.75). */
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
  const [rise] = useState(() => new Animated.Value(90));
  useEffect(() => {
    spring(rise, { toValue: 0, useNativeDriver: true, speed: 16, bounciness: 9 }).start();
  }, [rise]);
  return (
    <Animated.View
      style={[styles.bar, { transform: [{ translateY: rise }] }]}
      accessibilityLiveRegion="polite"
    >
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
    </Animated.View>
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
