import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { useMascotOn, useRooms, useStepTitles, useTaskViews } from '@/db/hooks';
import { formatRelativeDay } from '@/domain/dates';
import { fold } from '@/domain/quickAdd';
import { searchTasks } from '@/domain/search';
import { useToday } from '@/lib/useToday';
import { Card, EmptyState } from '@/ui/components';
import { colors, radius, spacing } from '@/ui/theme';

/** Buscar tareas (0.40, propuesta 14): por nombre, habitación o pasos. */
export default function Buscar() {
  const today = useToday();
  const { views } = useTaskViews(today);
  const rooms = useRooms();
  const steps = useStepTitles();
  const mascot = useMascotOn();
  const [query, setQuery] = useState('');

  const hits = searchTasks(
    query,
    views.map((v) => ({ ...v, steps: steps.get(v.id) ?? [] })),
  ).slice(0, 50);
  const q = fold(query.trim());
  const roomHits = q ? rooms.filter((r) => fold(r.name).includes(q)) : [];

  const when = (v: (typeof views)[number]) => {
    if (v.doneTodayId) return 'hecha hoy';
    if (v.waiting) return 'espera a otra tarea';
    if (v.overdueDays > 0)
      return v.overdueDays === 1 ? 'vencida ayer' : `vencida hace ${v.overdueDays} días`;
    return `toca ${formatRelativeDay(v.due, today)}`;
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.field}>
        <Ionicons name="search" size={20} color={colors.textSecondary} />
        <TextInput
          accessibilityLabel="Buscar tareas"
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder="Nombre, habitación o paso…"
          placeholderTextColor={colors.textSecondary}
          returnKeyType="search"
          style={styles.input}
        />
        {query.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Borrar la búsqueda"
            onPress={() => setQuery('')}
            hitSlop={8}
          >
            <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
          </Pressable>
        )}
      </View>

      {query.trim() === '' ? (
        <Text style={styles.hint}>
          Escribe parte del nombre («nevera»), una habitación («baño») o un paso («espejo»). No
          importan las tildes.
        </Text>
      ) : hits.length === 0 && roomHits.length === 0 ? (
        <EmptyState
          mascot={mascot ? 'thinking' : null}
          title="No encuentro nada"
          body={`Ninguna tarea tiene «${query.trim()}» en el nombre, la habitación o los pasos.`}
          actions={[
            {
              label: `Crear «${query.trim()}»`,
              onPress: () =>
                router.push({ pathname: '/tarea/nueva', params: { title: query.trim() } }),
            },
          ]}
        />
      ) : (
        <>
          {roomHits.length > 0 && (
            <View style={styles.rooms}>
              {roomHits.map((r) => (
                <Pressable
                  key={r.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Abrir la habitación ${r.name}`}
                  onPress={() =>
                    router.push({ pathname: '/habitacion/[id]', params: { id: r.id } })
                  }
                  style={({ pressed }) => [styles.room, pressed && { opacity: 0.7 }]}
                >
                  <Ionicons name="grid-outline" size={16} color={colors.primaryDark} />
                  <Text style={styles.roomText}>{r.name}</Text>
                </Pressable>
              ))}
            </View>
          )}
          <Text style={styles.count} accessibilityLiveRegion="polite">
            {hits.length === 1 ? '1 tarea' : `${hits.length} tareas`}
          </Text>
          <Card style={{ gap: 0, paddingVertical: spacing.xs }}>
            {hits.map(({ item, field, step }, i) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`${item.title}, ${item.roomName}, ${when(item)}${
                  field === 'step' && step ? `, paso «${step}»` : ''
                }`}
                onPress={() => router.push({ pathname: '/tarea/[id]', params: { id: item.id } })}
                style={({ pressed }) => [
                  styles.row,
                  i > 0 && styles.divider,
                  pressed && { opacity: 0.7 },
                ]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.title, item.doneTodayId && styles.done]}>{item.title}</Text>
                  <Text
                    style={[styles.meta, item.overdueDays > 0 && !item.doneTodayId && styles.late]}
                  >
                    {item.roomName} · {when(item)}
                  </Text>
                  {field === 'step' && step && <Text style={styles.step}>Paso: {step}</Text>}
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
              </Pressable>
            ))}
          </Card>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, gap: spacing.md },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
  },
  input: { flex: 1, fontSize: 16, color: colors.ink, paddingVertical: spacing.md },
  hint: { fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  count: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  rooms: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  room: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.primarySoft,
  },
  roomText: { fontSize: 14, fontWeight: '700', color: colors.primaryDark },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    minHeight: 56,
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  title: { fontSize: 16, fontWeight: '600', color: colors.ink },
  done: { color: colors.textSecondary, textDecorationLine: 'line-through' },
  meta: { fontSize: 13, color: colors.textSecondary },
  late: { color: colors.danger },
  step: { fontSize: 13, fontWeight: '600', color: colors.primaryDark },
});
