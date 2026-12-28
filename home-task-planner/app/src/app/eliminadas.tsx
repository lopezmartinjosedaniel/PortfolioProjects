import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useMascotOn, useMembers, useRecentlyDeleted } from '@/db/hooks';
import { deletedWhen, restoreRoom, restoreTask, TRASH_DAYS, type TrashItem } from '@/db/trash';
import { useToday } from '@/lib/useToday';
import { EmptyState } from '@/ui/components';
import { colors, radius, spacing } from '@/ui/theme';

/**
 * Eliminadas hace poco (0.92, QB2): tareas y habitaciones eliminadas en los últimos 30 días,
 * con quién y cuándo; «Recuperar» las devuelve (una habitación, con sus tareas).
 */
export default function Eliminadas() {
  const today = useToday();
  const [now] = useState(() => new Date());
  const items = useRecentlyDeleted(now);
  const people = useMembers();
  const mascot = useMascotOn();
  const [done, setDone] = useState<string | null>(null);
  const who = (id: string | null) => {
    const p = people.find((m) => m.id === id);
    if (!p) return null;
    return p.isMe ? 'tú' : p.name;
  };
  const line = (i: TrashItem) => {
    const what =
      i.kind === 'room'
        ? `Habitación${i.taskCount ? ` con ${i.taskCount} ${i.taskCount === 1 ? 'tarea' : 'tareas'}` : ''}`
        : (i.roomName ?? 'Tarea');
    const by = who(i.deletedBy);
    return `${what} · ${by ? `${by}, ` : ''}${deletedWhen(i.deletedAt, today)}`;
  };
  const restore = (i: TrashItem) => {
    const ok =
      i.kind === 'room' ? restoreRoom(db, i.id, new Date()) : restoreTask(db, i.id, new Date());
    setDone(ok ? `«${i.title}» ha vuelto.` : `No se pudo recuperar «${i.title}».`);
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.help}>
        Se guardan {TRASH_DAYS} días. Al recuperar una habitación vuelven sus tareas; lo hecho antes
        se conserva.
      </Text>
      {done && (
        <Text style={styles.done} accessibilityLiveRegion="polite">
          {done}
        </Text>
      )}
      {items.length === 0 ? (
        <EmptyState
          mascot={mascot ? 'happy' : null}
          title="No hay nada eliminado"
          body={`Lo que se elimine se podrá recuperar aquí durante ${TRASH_DAYS} días.`}
        />
      ) : (
        <View style={styles.list}>
          {items.map((i) => (
            <View key={`${i.kind}-${i.id}`} style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{i.title}</Text>
                <Text style={styles.sub}>{line(i)}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Recuperar ${i.title}`}
                onPress={() => restore(i)}
                hitSlop={8}
                style={({ pressed }) => [styles.action, pressed && { opacity: 0.7 }]}
              >
                <Text style={styles.actionText}>Recuperar</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  help: { fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  done: { fontSize: 14, fontWeight: '600', color: colors.primaryDark },
  list: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surface },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 60,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  title: { fontSize: 15, fontWeight: '600', color: colors.ink },
  sub: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm },
  actionText: { fontSize: 15, fontWeight: '700', color: colors.primaryDark },
});
