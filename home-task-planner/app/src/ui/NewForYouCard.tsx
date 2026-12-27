import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatRelativeDay, type ISODate } from '@/domain/dates';

import { colors, radius, spacing } from './theme';

/**
 * «Nueva para ti» (0.86, lienzo de UX 24, RV6): el día que el ajuste automático te da tareas
 * de los próximos días, se ven aquí, sin notificación. Al tocar una, su ficha dice por qué.
 * Desaparece al día siguiente o con «Entendido».
 */
export function NewForYouCard({
  tasks,
  today,
  onDismiss,
}: {
  tasks: { id: string; title: string; due: ISODate }[];
  today: ISODate;
  onDismiss: () => void;
}) {
  if (tasks.length === 0) return null;
  return (
    <View style={styles.card} accessibilityRole="summary">
      <Text style={styles.title}>
        {tasks.length === 1 ? 'Nueva para ti' : `${tasks.length} nuevas para ti`}
      </Text>
      <Text style={styles.body}>El reparto se ha ajustado hoy y te ha dado:</Text>
      {tasks.map((t) => (
        <Pressable
          key={t.id}
          accessibilityRole="button"
          accessibilityLabel={`${t.title}, ${formatRelativeDay(t.due, today)}. Abrir`}
          onPress={() => router.push({ pathname: '/tarea/[id]', params: { id: t.id } })}
          hitSlop={4}
        >
          <Text style={styles.row}>
            «{t.title}» · {formatRelativeDay(t.due <= today ? today : t.due, today)}
          </Text>
        </Pressable>
      ))}
      <Text accessibilityRole="button" style={styles.action} onPress={onDismiss}>
        Entendido
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  title: { fontSize: 15, fontWeight: '800', color: colors.ink },
  body: { fontSize: 13, lineHeight: 19, color: colors.ink },
  row: { fontSize: 14, fontWeight: '700', color: colors.primaryDark, paddingVertical: 2 },
  action: { fontSize: 14, fontWeight: '700', color: colors.ink, paddingVertical: spacing.xs },
});
