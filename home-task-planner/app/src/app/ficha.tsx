import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useMe, useMembers, useRooms, useTaskViews } from '@/db/hooks';
import { splitByAssignee } from '@/db/views';
import { matchesTitle, pendingToday } from '@/domain/tile';
import { useToday } from '@/lib/useToday';
import { Chip, FieldLabel, TextField } from '@/ui/components';
import { QuickAdd } from '@/ui/QuickAdd';
import { colors, radius, spacing } from '@/ui/theme';
import { useQuickAdd } from '@/ui/useQuickAdd';

/**
 * Hoja de la ficha de Ajustes rápidos (0.73, lienzo 11.3; hogarin://ficha). «Ya lo hice» lleva
 * a Hoy, que la marca como siempre (coste de las compras, celebración y deshacer). «Añadir
 * tarea» es el mismo «Añadir tarea…» de Hoy.
 */
export default function FichaScreen() {
  const today = useToday();
  const me = useMe();
  const people = useMembers();
  const rooms = useRooms();
  const { views } = useTaskViews(today);
  const quick = useQuickAdd(rooms);
  const [tab, setTab] = useState<'done' | 'add'>('done');
  const [query, setQuery] = useState('');

  const mine = useMemo(
    () =>
      pendingToday(splitByAssignee(views, people.length > 1 ? (me?.id ?? null) : null).mine, today),
    [views, people.length, me?.id, today],
  );
  const found = useMemo(
    () =>
      query.trim()
        ? views.filter((v) => !v.doneTodayId && matchesTitle(v.title, query)).slice(0, 20)
        : [],
    [views, query],
  );
  const list = query.trim() ? found : mine;
  const markDone = (id: string) => router.replace({ pathname: '/', params: { hecha: id } });

  return (
    <View style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.tabs} accessibilityRole="tablist">
          <Chip label="Ya lo hice" selected={tab === 'done'} onPress={() => setTab('done')} />
          <Chip label="Añadir tarea" selected={tab === 'add'} onPress={() => setTab('add')} />
        </View>
        {tab === 'done' ? (
          <View style={{ gap: spacing.sm }}>
            <TextField
              label="Buscar otra tarea"
              value={query}
              onChangeText={setQuery}
              placeholder="Por ejemplo, horno"
            />
            <FieldLabel>{query.trim() ? 'Encontradas' : '¿Qué has hecho? · Lo de hoy'}</FieldLabel>
            {list.length === 0 && (
              <Text style={styles.help}>
                {query.trim() ? 'Ninguna tarea se llama así.' : 'No te queda nada para hoy. 🎉'}
              </Text>
            )}
            {list.map((t) => (
              <Pressable
                key={t.id}
                accessibilityRole="button"
                accessibilityLabel={`Marcar «${t.title}» como hecha`}
                onPress={() => markDone(t.id)}
                style={styles.row}
              >
                <View style={styles.circle} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{t.title}</Text>
                  <Text style={styles.help}>
                    {t.roomName}
                    {t.due < today ? ' · vencida' : t.due === today ? ' · hoy' : ''}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : rooms.length > 0 ? (
          <View style={{ gap: spacing.sm }}>
            <QuickAdd
              rooms={rooms}
              defaultRoomId={rooms[0].id}
              today={today}
              onAdd={quick.add}
              onMore={quick.more}
            />
          </View>
        ) : (
          <Text style={styles.help}>Primero crea una habitación en Hogarín.</Text>
        )}
      </ScrollView>
      {quick.snackbar}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg },
  tabs: { flexDirection: 'row', gap: spacing.sm },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  circle: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.primary },
  title: { fontSize: 15, fontWeight: '600', color: colors.ink },
  help: { fontSize: 13, color: colors.textSecondary },
});
