import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from './components';
import { Mascot, type Expression } from './Mascot';
import { colors, radius, spacing } from './theme';

/**
 * Consejo de la primera vez (espec. HU14.5): Hogarín explica en una o dos frases una
 * pantalla o una función. Se cierra con «Entendido» y no vuelve a salir.
 */
export function TipCard({
  title,
  body,
  mascot,
  expression = 'thinking',
  action,
  onDismiss,
  children,
}: {
  title: string;
  body: string;
  mascot: boolean;
  expression?: Expression;
  action?: { label: string; onPress: () => void };
  onDismiss: () => void;
  /** Algo más bajo el texto (p. ej. la leyenda de la barra). */
  children?: React.ReactNode;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        {mascot && <Mascot expression={expression} size={56} />}
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
        </View>
      </View>
      {children}
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={onDismiss}
          hitSlop={8}
          style={styles.dismiss}
        >
          <Text style={styles.dismissText}>{action ? 'Ahora no' : 'Entendido'}</Text>
        </Pressable>
        {action && (
          <View style={{ flex: 1 }}>
            <Button label={action.label} onPress={action.onPress} />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { fontSize: 16, fontWeight: '800', color: colors.primaryDark },
  body: { fontSize: 14, lineHeight: 20, color: colors.ink },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.lg,
  },
  dismiss: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm },
  dismissText: { fontSize: 15, fontWeight: '700', color: colors.primaryDark },
});
