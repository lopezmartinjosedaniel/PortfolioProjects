import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { clearTimer, getActiveTimer, pauseTimer, resumeTimer, startTimer } from '@/db/habitsRepo';
import { useActiveTimer, useMe, useRoutineViews, useTaskViews } from '@/db/hooks';
import { completeTask } from '@/db/repo';
import { toISODate } from '@/domain/dates';
import { elapsedMs, formatClock, minutesFromMs } from '@/domain/timer';
import { useNow } from '@/lib/useNow';
import { useToday } from '@/lib/useToday';
import { ensureNotificationPermission } from '@/notifications/setup';
import { Button, Card, EmptyState, ProgressBar } from '@/ui/components';
import { colors, spacing } from '@/ui/theme';

type Result = { taskId: string; title: string; minutes: number | null };

/** Modo rutina (espec. M8): recorre las tareas en orden con temporizador encadenado. */
export default function RecorrerRutina() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const today = useToday();
  const me = useMe();
  const { views } = useTaskViews(today);
  const routine = useRoutineViews(today, views).find((r) => r.id === id);
  const timer = useActiveTimer();
  const running = timer !== null && timer.pausedAt === null;
  const now = useNow();

  // Lista fija al empezar: completar tareas no la reordena.
  const [queue, setQueue] = useState<string[] | null>(null);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [finished, setFinished] = useState(false);
  const asked = useRef(false);

  useEffect(() => {
    if (queue || !routine || !me || asked.current) return;
    const ids = routine.pending.map((t) => t.id);
    const current = getActiveTimer(db);
    const begin = (start: number) => {
      setQueue(ids);
      setIndex(start);
      if (ids.length === 0) return;
      const existing = getActiveTimer(db);
      if (!(existing?.routineId === routine.id && existing.taskId === ids[start])) {
        startTimer(db, {
          memberId: me.id,
          taskId: ids[start],
          routineId: routine.id,
          now: new Date(),
        });
      }
      ensureNotificationPermission().catch(() => undefined);
    };
    // Si se cerró la app a mitad de la rutina, se retoma en la tarea que se estaba cronometrando.
    if (current?.routineId === routine.id && ids.includes(current.taskId)) {
      begin(ids.indexOf(current.taskId));
      return;
    }
    if (current) {
      asked.current = true;
      Alert.alert(
        'Ya hay un temporizador',
        'Para empezar la rutina se descartará el temporizador en marcha.',
        [
          { text: 'Cancelar', style: 'cancel', onPress: () => router.back() },
          { text: 'Descartar y empezar', style: 'destructive', onPress: () => begin(0) },
        ],
      );
      return;
    }
    begin(0);
  }, [queue, routine, me]);

  if (!routine || !me) return null;

  const byId = new Map(views.map((v) => [v.id, v]));
  const total = queue?.length ?? 0;

  const advance = (result: Result) => {
    const nextResults = [...results, result];
    setResults(nextResults);
    const next = index + 1;
    if (!queue || next >= queue.length) {
      clearTimer(db);
      setFinished(true);
      return;
    }
    setIndex(next);
    startTimer(db, {
      memberId: me.id,
      taskId: queue[next],
      routineId: routine.id,
      now: new Date(),
    });
  };

  const done = () => {
    if (!queue || !timer) return;
    const at = new Date();
    const minutes = minutesFromMs(elapsedMs(timer, at.getTime()));
    const taskId = queue[index];
    completeTask(db, { taskId, memberId: me.id, today: toISODate(at), now: at, minutes });
    advance({ taskId, title: byId.get(taskId)?.title ?? 'Tarea', minutes });
  };

  const skip = () => {
    if (!queue) return;
    const taskId = queue[index];
    advance({ taskId, title: byId.get(taskId)?.title ?? 'Tarea', minutes: null });
  };

  const stop = () =>
    Alert.alert('Terminar la rutina', 'La tarea actual no se marcará como hecha.', [
      { text: 'Seguir', style: 'cancel' },
      {
        text: 'Terminar',
        style: 'destructive',
        onPress: () => {
          clearTimer(db);
          setFinished(true);
        },
      },
    ]);

  const header = <Stack.Screen options={{ title: routine.name }} />;

  if (finished || (queue && queue.length === 0)) {
    const doneResults = results.filter((r) => r.minutes !== null);
    const minutes = doneResults.reduce((s, r) => s + (r.minutes ?? 0), 0);
    const skipped = results.length - doneResults.length;
    return (
      <ScrollView contentContainerStyle={styles.screen}>
        {header}
        {results.length === 0 ? (
          <EmptyState title="Nada pendiente" body="Hoy no queda ninguna tarea de esta rutina." />
        ) : (
          <Card style={styles.summary}>
            <Text style={styles.summaryTitle}>
              {doneResults.length} de {total} hechas · {minutes} min
            </Text>
            {skipped > 0 && (
              <Text style={styles.muted}>
                {skipped} {skipped === 1 ? 'saltada' : 'saltadas'}: siguen pendientes en Hoy.
              </Text>
            )}
            {results.map((r) => (
              <View key={r.taskId} style={styles.resultRow}>
                <Ionicons
                  name={r.minutes === null ? 'play-skip-forward' : 'checkmark-circle'}
                  size={20}
                  color={r.minutes === null ? colors.textSecondary : colors.primary}
                />
                <Text style={styles.resultTitle}>{r.title}</Text>
                <Text style={styles.muted}>
                  {r.minutes === null ? 'saltada' : `${r.minutes} min`}
                </Text>
              </View>
            ))}
          </Card>
        )}
        <Button label="Volver" onPress={() => router.back()} />
      </ScrollView>
    );
  }

  if (!queue) return header;

  const current = byId.get(queue[index]);
  const isCurrentTimer = timer?.taskId === queue[index];
  const ms = timer && isCurrentTimer ? elapsedMs(timer, now) : 0;
  const nextTask = byId.get(queue[index + 1] ?? '');

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      {header}
      <View style={{ gap: spacing.sm }}>
        <Text style={styles.muted}>
          Tarea {index + 1} de {total}
        </Text>
        <ProgressBar value={index / total} />
      </View>

      <View style={{ gap: spacing.xs }}>
        <Text style={styles.muted}>{current?.roomName}</Text>
        <Text style={styles.title}>{current?.title ?? 'Tarea'}</Text>
      </View>

      <Card style={styles.clockCard}>
        <Text
          accessibilityRole="timer"
          accessibilityLabel={`Tiempo: ${formatClock(ms)}`}
          style={[styles.clock, !running && { color: colors.textSecondary }]}
        >
          {formatClock(ms)}
        </Text>
        <Text style={styles.muted}>
          {running ? 'En marcha' : 'En pausa'}
          {current ? ` · estimado ~${current.estMinutes} min` : ''}
        </Text>
      </Card>

      <View style={{ gap: spacing.md }}>
        <Button label="Hecha · siguiente" onPress={done} disabled={!isCurrentTimer} />
        <View style={styles.row}>
          <Button
            label={running ? 'Pausar' : 'Reanudar'}
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => (running ? pauseTimer(db, new Date()) : resumeTimer(db, new Date()))}
          />
          <Button label="Saltar" variant="secondary" style={{ flex: 1 }} onPress={skip} />
        </View>
        <Button label="Terminar rutina" variant="danger" onPress={stop} />
      </View>

      {nextTask && <Text style={styles.muted}>Después: {nextTask.title}</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: spacing.xl, gap: spacing.xl, backgroundColor: colors.background, flexGrow: 1 },
  title: { fontSize: 26, fontWeight: '700', color: colors.ink },
  muted: { fontSize: 13, color: colors.textSecondary },
  clockCard: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl },
  clock: { fontSize: 64, fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', gap: spacing.md },
  summary: { gap: spacing.md },
  summaryTitle: { fontSize: 22, fontWeight: '700', color: colors.primaryDark },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  resultTitle: { flex: 1, fontSize: 15, color: colors.ink },
});
