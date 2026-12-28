import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { CoachMessage } from '@/domain/coach';

import { Mascot } from './Mascot';
import { colors, radius, spacing } from './theme';

/** El mensaje de Hogarín en Hoy (HU14.10): bocadillo pequeño, se cierra hasta mañana. */
export function CoachCard({
  message,
  onAction,
  onClose,
}: {
  message: CoachMessage;
  onAction: () => void;
  onClose: () => void;
}) {
  return (
    <View style={styles.row}>
      <Mascot expression={message.expression} size={48} />
      <View style={styles.bubble}>
        <Text style={styles.text}>{message.text}</Text>
        <View style={styles.actions}>
          {message.action && (
            <Pressable accessibilityRole="button" onPress={onAction} hitSlop={8}>
              <Text style={styles.link}>{message.action.label}</Text>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar el mensaje de Hogarín hasta mañana"
            onPress={onClose}
            hitSlop={8}
          >
            <Text style={styles.close}>Cerrar</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  bubble: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderTopLeftRadius: 4,
    padding: spacing.md,
    gap: spacing.sm,
  },
  text: { fontSize: 14, lineHeight: 20, color: colors.ink },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.lg },
  link: { fontSize: 14, fontWeight: '700', color: colors.primary },
  close: { fontSize: 14, fontWeight: '600', color: colors.textSecondary },
});
