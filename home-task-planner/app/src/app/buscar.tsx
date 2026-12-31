import Ionicons from '@expo/vector-icons/Ionicons';
import { seasonReturn } from '@/domain/season';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { useMascotOn, useRooms, useStepTitles, useTaskViews } from '@/db/hooks';
import { CATEGORIES, type TaskCategory } from '@/domain/categories';
import { overdueText } from '@/domain/calm';
import { formatRelativeDay } from '@/domain/dates';
import { fold } from '@/domain/quickAdd';
import { searchTasks } from '@/domain/search';
import { searchGuides } from '@/domain/taskGuides';
import { useToday } from '@/lib/useToday';
import { Card, Chip, EmptyState } from '@/ui/components';
import { isCalm } from '@/ui/calm';
import { colors, radius, spacing } from '@/ui/theme';

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Buscar tareas (0.40, propuesta 14): por nombre, habitación o pasos. */
export default function Buscar() {
  const today = useToday();
  const { views } = useTaskViews(today);
  const rooms = useRooms();
  const steps = useStepTitles();
  const mascot = useMascotOn();
  const [query, setQuery] = useState('');
  // Tipo de tarea (0.84, RA5): solo las de ese tipo; sin texto, todas las de ese tipo.
  const [category, setCategory] = useState<TaskCategory | null>(null);
  const present = CATEGORIES.filter((c) => views.some((v) => v.category === c.id));

  const items = views
    .filter((v) => !category || v.category === category)
    .map((v) => ({ ...v, steps: steps.get(v.id) ?? [] }));
  const hits = (
    query.trim() === '' && category
      ? [...items]
          .sort((a, b) => a.due.localeCompare(b.due))
          .map((item) => ({ item, field: 'title' as const, step: undefined }))
      : searchTasks(query, items)
  ).slice(0, 50);
  const q = fold(query.trim());
  const roomHits = q ? rooms.filter((r) => fold(r.name).includes(q)) : [];
  // Guías de tareas (0.105, lienzo 45.2, TG7 A): «fregar» también da «Cómo fregar el suelo».
  const guideHits = q ? searchGuides(query).slice(0, 4) : [];

  const when = (v: (typeof views)[number]) => {
    if (v.doneTodayId) return 'hecha hoy';
    if (v.paused) return 'en pausa';
    if (v.offSeason && v.season) return `fuera de temporada, ${seasonReturn(today, v.season)}`;
    if (v.waiting) return 'espera a otra tarea';
    if (v.overdueDays > 0) return lowerFirst(overdueText(v.overdueDays, isCalm(), today, v.due));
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

      {present.length > 1 && (
        <View style={styles.chips} accessibilityRole="radiogroup">
          {present.map((c) => (
            <Chip
              key={c.id}
              label={`${c.emoji} ${c.label}`}
              selected={category === c.id}
              onPress={() => setCategory(category === c.id ? null : c.id)}
            />
          ))}
        </View>
      )}

      {query.trim() === '' && !category ? (
        <Text style={styles.hint}>
          Escribe parte del nombre («nevera»), una habitación («baño») o un paso («espejo»). No
          importan las tildes.
        </Text>
      ) : hits.length === 0 && roomHits.length === 0 && guideHits.length === 0 ? (
        <EmptyState
          mascot={mascot ? 'thinking' : null}
          title="No encuentro nada"
          body={
            category && !query.trim()
              ? 'No hay tareas de este tipo.'
              : `Ninguna tarea${category ? ' de este tipo' : ''} tiene «${query.trim()}» en el nombre, la habitación o los pasos.`
          }
          actions={
            query.trim()
              ? [
                  {
                    label: `Crear «${query.trim()}»`,
                    onPress: () =>
                      router.push({ pathname: '/tarea/nueva', params: { title: query.trim() } }),
                  },
                ]
              : undefined
          }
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
          {guideHits.length > 0 && (
            <View style={styles.rooms}>
              {guideHits.map((g) => (
                <Pressable
                  key={g.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Guía: ${g.title}`}
                  onPress={() => router.push({ pathname: '/guias', params: { open: g.id } })}
                  style={({ pressed }) => [styles.room, pressed && { opacity: 0.7 }]}
                >
                  <Ionicons name="help-buoy-outline" size={16} color={colors.primaryDark} />
                  <Text style={styles.roomText}>{g.title}</Text>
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
  content: { padding: spacing.lg, gap: spacing.md },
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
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
