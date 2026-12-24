import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { mergeTasks } from '@/db/duplicates';
import { useLocalSetting, useMascotOn, useTaskViews } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import type { TaskView } from '@/db/views';
import { formatRelativeDay } from '@/domain/dates';
import {
  DUPLICATES_DISMISSED_KEY,
  duplicatePairs,
  pairKey,
  parseDismissed,
} from '@/domain/duplicates';
import { useToday } from '@/lib/useToday';
import { Button, Card, EmptyState } from '@/ui/components';
import { alertSheet } from '@/ui/confirm';
import { taskMeta } from '@/ui/TaskRow';
import { colors, spacing } from '@/ui/theme';

/**
 * Tareas que parecen la misma en una habitación (espec. HU4.9, 0.37.0): fusionar en una
 * (se queda la elegida con el historial de las dos) o decir que no son la misma.
 */
export default function Duplicados() {
  const today = useToday();
  const { views } = useTaskViews(today);
  const mascot = useMascotOn();
  const dismissedSetting = useLocalSetting(DUPLICATES_DISMISSED_KEY);
  const pairs = duplicatePairs(views, parseDismissed(dismissedSetting));

  const dismiss = (a: TaskView, b: TaskView) => {
    const set = parseDismissed(dismissedSetting);
    set.add(pairKey(a.id, b.id));
    setLocal(db, DUPLICATES_DISMISSED_KEY, [...set].join(','));
  };

  const merge = (keep: TaskView, drop: TaskView) =>
    alertSheet(
      `Quedarse con «${keep.title}»`,
      `«${drop.title}» se borra y su historial pasa a esta. Se mantienen la frecuencia y los ajustes de «${keep.title}» (${taskMeta(keep)}).`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Fusionar', onPress: () => mergeTasks(db, keep.id, drop.id, new Date()) },
      ],
    );

  const line = (t: TaskView) =>
    `${taskMeta(t)} · ${t.lastDone ? `hecha ${formatRelativeDay(t.lastDone, today)}` : 'sin hacer aún'}`;

  if (pairs.length === 0) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <EmptyState
          mascot={mascot ? 'happy' : null}
          title="Sin duplicadas"
          body="No hay tareas repetidas en ninguna habitación."
          actions={[{ label: 'Volver', onPress: () => router.back() }]}
        />
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.help}>
        Estas tareas parecen la misma en su habitación (puede pasar si dos personas la añaden a la
        vez). Elige con cuál quedarte: la otra se borra y su historial pasa a la que queda.
      </Text>
      {pairs.map(([a, b]) => (
        <Card key={pairKey(a.id, b.id)} style={{ gap: spacing.md }}>
          <Text style={styles.room} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
            {a.roomName}
          </Text>
          {[a, b].map((t) => (
            <View key={t.id} style={{ gap: 2 }}>
              <Text style={styles.title}>{t.title}</Text>
              <Text style={styles.help}>{line(t)}</Text>
            </View>
          ))}
          <Button label={`Quedarse con «${a.title}»`} onPress={() => merge(a, b)} />
          <Button
            label={`Quedarse con «${b.title}»`}
            variant="secondary"
            onPress={() => merge(b, a)}
          />
          <Button
            label="No son la misma"
            variant="secondary"
            style={{ borderWidth: 0 }}
            onPress={() => dismiss(a, b)}
          />
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 60 },
  help: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  room: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.primary,
  },
  title: { fontSize: 16, fontWeight: '700', color: colors.ink },
});
