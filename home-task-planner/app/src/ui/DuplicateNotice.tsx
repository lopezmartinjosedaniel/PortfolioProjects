import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from './theme';

/**
 * Aviso en línea de tarea parecida (0.37.0, HU4.9): no bloquea, solo avisa y deja verla.
 */
export function DuplicateNotice({
  title,
  roomName,
  onOpen,
}: {
  title: string;
  roomName: string;
  onOpen?: () => void;
}) {
  return (
    <View style={styles.box} accessibilityLiveRegion="polite">
      <Ionicons name="copy-outline" size={18} color={colors.warningText} />
      <Text style={styles.text}>
        Ya existe «{title}» en {roomName}.
      </Text>
      {onOpen && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ver «${title}»`}
          onPress={onOpen}
          hitSlop={8}
        >
          <Text style={styles.link}>Ver</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.warningSoft,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  text: { flex: 1, fontSize: 13, color: colors.warningText },
  link: { fontSize: 14, fontWeight: '700', color: colors.warningText },
});
