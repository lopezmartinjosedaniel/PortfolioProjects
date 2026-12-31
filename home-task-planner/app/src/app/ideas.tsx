import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { setLocal } from '@/db/personalRepo';
import { useHousehold, useMascotOn, useRooms } from '@/db/hooks';
import { createTask, deleteTask } from '@/db/repo';
import { toISODate } from '@/domain/dates';
import {
  IDEAS,
  IDEAS_DISMISSED_KEY,
  IDEAS_SEEN_KEY,
  withId,
  withoutId,
  type Idea,
  type IdeaKind,
} from '@/domain/ideas';
import { useToday } from '@/lib/useToday';
import { Button, EmptyState } from '@/ui/components';
import { Segmented } from '@/ui/Segmented';
import { colors, radius, spacing } from '@/ui/theme';
import { showUndo } from '@/ui/undoToast';
import { useIdeas } from '@/ui/useIdeas';

type Tab = IdeaKind | 'descartadas';

const every = (d: number) =>
  d === 1
    ? 'cada día'
    : d === 7
      ? 'cada semana'
      : d === 14
        ? 'cada 2 semanas'
        : d === 30
          ? 'cada mes'
          : d === 365
            ? 'cada año'
            : `cada ${d} días`;

/**
 * «Ideas para tu casa» (0.105, lienzo de UX 46.1): tareas y mejoras que el hogar no tiene.
 * Añadir es un toque con «Deshacer» (TR3 A); «No me interesa» la guarda en Descartadas (TR4 A).
 * Hogarín no añade nada sin que se toque.
 */
export default function Ideas() {
  const today = useToday();
  const { household } = useHousehold();
  const rooms = useRooms();
  const mascot = useMascotOn();
  const { available, dismissed, dismissedRaw, seenRaw } = useIdeas(today);
  const [tab, setTab] = useState<Tab>('tarea');

  // Al abrir, las ideas que se ven dejan de contar como nuevas (TR1 A).
  const ids = available.map((i) => i.id).join(',');
  useEffect(() => {
    if (!ids) return;
    let raw = seenRaw;
    for (const id of ids.split(',')) raw = withId(raw, id);
    if (raw !== seenRaw) setLocal(db, IDEAS_SEEN_KEY, raw);
    // Solo cuando cambian las ideas disponibles.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);

  if (!household || rooms.length === 0) return null;

  const roomFor = (idea: Idea) =>
    (idea.room && rooms.find((r) => r.type === idea.room)) ||
    rooms.find((r) => r.type === 'salon') ||
    rooms[0];

  const add = (idea: Idea) => {
    const now = new Date();
    const id = createTask(db, {
      householdId: household.id,
      roomId: roomFor(idea).id,
      title: idea.title,
      frequencyDays: idea.frequencyDays,
      intensity: idea.intensity,
      today: toISODate(now),
      now,
      wholeHouse: idea.room === null,
    });
    showUndo(`«${idea.title}» añadida`, () => deleteTask(db, id, new Date()));
  };
  const adjust = (idea: Idea) =>
    router.push({
      pathname: '/tarea/nueva',
      params: { title: idea.title, freq: String(idea.frequencyDays), roomId: roomFor(idea).id },
    });
  const dismiss = (idea: Idea) => {
    setLocal(db, IDEAS_DISMISSED_KEY, withId(dismissedRaw, idea.id));
    showUndo(`«${idea.title}» en Descartadas`, () =>
      setLocal(db, IDEAS_DISMISSED_KEY, withoutId(dismissedRaw, idea.id)),
    );
  };
  const restore = (idea: Idea) =>
    setLocal(db, IDEAS_DISMISSED_KEY, withoutId(dismissedRaw, idea.id));

  const open = available.filter((i) => !dismissed.includes(i.id));
  const tasks = open.filter((i) => i.kind === 'tarea');
  const better = open.filter((i) => i.kind === 'mejora');
  const gone = IDEAS.filter((i) => dismissed.includes(i.id));
  const list = tab === 'tarea' ? tasks : tab === 'mejora' ? better : gone;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.intro}>
        Sugerencias según lo que tenéis en casa. Añade solo lo que os sirva: Hogarín no añade nada
        sin que lo toques.
      </Text>
      <Segmented<Tab>
        label="Qué ideas ver"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'tarea', label: `Tareas (${tasks.length})` },
          { value: 'mejora', label: `Mejoras (${better.length})` },
          { value: 'descartadas', label: 'Descartadas' },
        ]}
      />
      {list.length === 0 ? (
        <EmptyState
          mascot={mascot ? 'happy' : null}
          title={tab === 'descartadas' ? 'Nada descartado' : 'No hay ideas nuevas'}
          body={
            tab === 'descartadas'
              ? 'Lo que marques como «No me interesa» queda aquí, por si cambias de idea.'
              : 'Ya tenéis todo lo que se me ocurre para vuestra casa. Volveré a mirar si añadís un aparato o cambia la temporada.'
          }
        />
      ) : (
        list.map((idea) => (
          <View key={idea.id} style={styles.card}>
            <Text style={styles.title}>{idea.title}</Text>
            <Text style={styles.meta}>
              {idea.room ? roomFor(idea).name : 'Toda la casa'} · {every(idea.frequencyDays)} ·{' '}
              {idea.minutes} min
            </Text>
            <Text style={styles.why}>{idea.why}</Text>
            {tab === 'descartadas' ? (
              <View style={styles.actions}>
                <Button label="Recuperar" variant="secondary" onPress={() => restore(idea)} />
              </View>
            ) : (
              <View style={styles.actions}>
                <Button label="Añadir" onPress={() => add(idea)} />
                <Button label="Ajustar" variant="secondary" onPress={() => adjust(idea)} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`No me interesa: ${idea.title}`}
                  onPress={() => dismiss(idea)}
                  hitSlop={8}
                  style={styles.no}
                >
                  <Text style={styles.noText}>No me interesa</Text>
                </Pressable>
              </View>
            )}
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl * 2 },
  intro: { fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, gap: 4 },
  title: { fontSize: 16, fontWeight: '700', color: colors.ink },
  meta: { fontSize: 13, color: colors.textSecondary },
  why: { fontSize: 13, lineHeight: 18, color: colors.ink },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  no: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.xs },
  noText: { fontSize: 14, fontWeight: '700', color: colors.textSecondary },
});
