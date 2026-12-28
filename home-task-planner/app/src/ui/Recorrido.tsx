import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { and, eq, isNull } from 'drizzle-orm';

import { db } from '@/db/client';
import { clearTimer, getActiveTimer, pauseTimer, resumeTimer, startTimer } from '@/db/habitsRepo';
import { useActiveTimer, useMe } from '@/db/hooks';
import type { TaskView } from '@/db/views';
import { completeTask } from '@/db/repo';
import { completions } from '@/db/schema';
import { toISODate } from '@/domain/dates';
import { elapsedMs, formatClock, minutesFromMs } from '@/domain/timer';
import { useNow } from '@/lib/useNow';
import { useToday } from '@/lib/useToday';
import { ensureNotificationPermission } from '@/notifications/setup';
import { Button, Card, EmptyState, ProgressBar } from '@/ui/components';
import { useChainGuard } from '@/ui/ChainSheet';
import { useCostPrompt } from '@/ui/useCostPrompt';
import { colors, fonts, spacing, heading } from '@/ui/theme';
import { alertSheet } from '@/ui/confirm';
import { celebrate } from '@/ui/celebrations';

type Result = { taskId: string; title: string; minutes: number | null };

/** Minutos registrados hoy por tarea (suma, por si se hizo dos veces). */
function minutesToday(today: string): Map<string, number> {
  const rows = db
    .select({ taskId: completions.taskId, minutes: completions.minutes })
    .from(completions)
    .where(and(eq(completions.doneOn, today), isNull(completions.deletedAt)))
    .all();
  const out = new Map<string, number>();
  rows.forEach((r) => out.set(r.taskId, (out.get(r.taskId) ?? 0) + r.minutes));
  return out;
}

export type RecorridoProps = {
  /** Clave del recorrido que se guarda en el temporizador (id de rutina o `habitacion:<id>`). */
  runId: string;
  title: string;
  /** Tareas pendientes en orden; undefined mientras se carga. */
  pending: string[] | undefined;
  views: TaskView[];
  /** «la rutina», «lo urgente»… */
  what: string;
  /** Texto cuando no queda nada que hacer. */
  emptyBody: string;
};

/**
 * Recorre tareas en orden con temporizador encadenado: modo rutina (espec. M8)
 * y «Hacer lo urgente» de una habitación (HU3.1).
 * La posición sale del temporizador guardado, así que el recorrido sigue bien aunque
 * se pulse «Hecha» o «Detener» en la notificación con la app cerrada.
 */
export function Recorrido({ runId, title, pending, views, what, emptyBody }: RecorridoProps) {
  const today = useToday();
  const me = useMe();
  const timer = useActiveTimer();
  const running = timer !== null && timer.pausedAt === null;
  const now = useNow();
  const cost = useCostPrompt();
  const chain = useChainGuard(views);

  // Lista fija al empezar: completar tareas no la reordena.
  const [queue, setQueue] = useState<string[] | null>(null);
  // Posición cuando no hay temporizador de la rutina (p. ej. tras «Saltar» o «Detener»).
  const [cursor, setCursor] = useState(0);
  const [stopped, setStopped] = useState(false);
  const asked = useRef(false);

  useEffect(() => {
    if (queue || !pending || !me || asked.current) return;
    const ids = pending;
    const current = getActiveTimer(db);
    const begin = (start: number) => {
      setQueue(ids);
      setCursor(start);
      if (ids.length === 0) return;
      const existing = getActiveTimer(db);
      if (!(existing?.routineId === runId && existing.taskId === ids[start])) {
        startTimer(db, {
          memberId: me.id,
          taskId: ids[start],
          routineId: runId,
          now: new Date(),
        });
      }
      ensureNotificationPermission().catch(() => undefined);
    };
    // Si se cerró la app a mitad de la rutina, se retoma en la tarea que se estaba cronometrando.
    if (current?.routineId === runId && ids.includes(current.taskId)) {
      begin(ids.indexOf(current.taskId));
      return;
    }
    if (current) {
      asked.current = true;
      alertSheet(
        'Ya hay un temporizador',
        `Para empezar ${what} se descartará el temporizador en marcha.`,
        [
          { text: 'Cancelar', style: 'cancel', onPress: () => router.back() },
          { text: 'Descartar y empezar', style: 'destructive', onPress: () => begin(0) },
        ],
      );
      return;
    }
    begin(0);
  }, [queue, pending, me, runId, what]);

  if (!pending || !me) return null;
  const header = <Stack.Screen options={{ title }} />;
  if (!queue) return header;

  const byId = new Map(views.map((v) => [v.id, v]));
  const total = queue.length;
  const isDone = (taskId: string) => !!byId.get(taskId)?.doneTodayId;

  // Posición actual: la tarea que se cronometra; si no hay, la primera sin hacer desde el cursor.
  const timerPos = timer?.routineId === runId ? queue.indexOf(timer.taskId) : -1;
  let pos = timerPos >= 0 ? timerPos : cursor;
  if (timerPos < 0) while (pos < total && isDone(queue[pos])) pos++;
  const finished = stopped || pos >= total;

  const startAt = (index: number) => {
    setCursor(index);
    if (index < total) {
      startTimer(db, {
        memberId: me.id,
        taskId: queue[index],
        routineId: runId,
        now: new Date(),
      });
    } else {
      clearTimer(db);
    }
  };

  const done = () => {
    if (!timer || timerPos < 0) return;
    const at = new Date();
    const minutes = minutesFromMs(elapsedMs(timer, at.getTime()));
    const taskId = queue[pos];
    const record = () =>
      cost.confirm({ title: byId.get(taskId)?.title ?? '' }, me.id, (paid) => {
        completeTask(db, {
          taskId,
          memberId: me.id,
          today: toISODate(at),
          now: at,
          minutes,
          cost: paid,
        });
        celebrate(pos + 1 >= total ? 'routine' : 'done');
        startAt(pos + 1);
      });
    // Encadenada cuya anterior no se ha hecho (0.82): pregunta antes, como en Hoy.
    const view = byId.get(taskId);
    if (!view) return record();
    chain.guard(view, record, (previous) => {
      completeTask(db, { taskId: previous.id, memberId: me.id, today: toISODate(at), now: at });
      record();
    });
  };

  const skip = () => startAt(pos + 1);

  const stop = () =>
    alertSheet(`Terminar ${what}`, 'La tarea actual no se marcará como hecha.', [
      { text: 'Seguir', style: 'cancel' },
      {
        text: 'Terminar',
        style: 'destructive',
        onPress: () => {
          if (timer?.routineId === runId) clearTimer(db);
          setStopped(true);
        },
      },
    ]);

  if (finished) {
    const minutesByTask = minutesToday(today);
    const results: Result[] = queue.slice(0, Math.min(pos, total)).map((taskId) => ({
      taskId,
      title: byId.get(taskId)?.title ?? 'Tarea',
      minutes: isDone(taskId) ? (minutesByTask.get(taskId) ?? 0) : null,
    }));
    const doneResults = results.filter((r) => r.minutes !== null);
    const minutes = doneResults.reduce((s, r) => s + (r.minutes ?? 0), 0);
    const skipped = results.length - doneResults.length;
    return (
      <ScrollView contentContainerStyle={styles.screen}>
        {header}
        {results.length === 0 ? (
          <EmptyState title="Nada pendiente" body={emptyBody} />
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

  const current = byId.get(queue[pos]);
  const timing = timerPos >= 0 && timer !== null;
  const ms = timing ? elapsedMs(timer, now) : 0;
  const nextTask = byId.get(queue[pos + 1] ?? '');

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      {header}
      <View style={{ gap: spacing.sm }}>
        <Text style={styles.muted}>
          Tarea {pos + 1} de {total}
        </Text>
        <ProgressBar value={pos / total} />
      </View>

      <View style={{ gap: spacing.xs }}>
        <Text style={styles.muted}>{current?.roomName}</Text>
        <Text style={styles.title}>{current?.title ?? 'Tarea'}</Text>
        {current?.note ? <Text style={styles.note}>{current.note}</Text> : null}
      </View>

      <Card style={styles.clockCard}>
        <Text
          accessibilityRole="timer"
          accessibilityLabel={`Tiempo: ${formatClock(ms)}`}
          style={[styles.clock, !(timing && running) && { color: colors.textSecondary }]}
        >
          {formatClock(ms)}
        </Text>
        <Text style={styles.muted}>
          {!timing ? 'Detenido' : running ? 'En marcha' : 'En pausa'}
          {current ? ` · estimado ~${current.estMinutes} min` : ''}
        </Text>
      </Card>

      <View style={{ gap: spacing.md }}>
        {timing ? (
          <Button label="Hecha · siguiente" onPress={done} />
        ) : (
          <Button label="Cronometrar esta tarea" onPress={() => startAt(pos)} />
        )}
        <View style={styles.row}>
          {timing && (
            <Button
              label={running ? 'Pausar' : 'Reanudar'}
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => (running ? pauseTimer(db, new Date()) : resumeTimer(db, new Date()))}
            />
          )}
          <Button label="Saltar" variant="secondary" style={{ flex: 1 }} onPress={skip} />
        </View>
        <Button label={`Terminar ${what}`} variant="danger" onPress={stop} />
      </View>

      {nextTask && <Text style={styles.muted}>Después: {nextTask.title}</Text>}
      {cost.sheet}
      {chain.element}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  note: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.warningText,
    backgroundColor: colors.warningSoft,
    borderRadius: 12,
    padding: 10,
    marginTop: 4,
  },
  screen: { padding: spacing.xl, gap: spacing.xl, backgroundColor: colors.background, flexGrow: 1 },
  title: { fontSize: heading(26), fontFamily: fonts.heading, color: colors.ink },
  muted: { fontSize: 13, color: colors.textSecondary },
  clockCard: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl },
  clock: { fontSize: 64, fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', gap: spacing.md },
  summary: { gap: spacing.md },
  summaryTitle: { fontSize: heading(22), fontFamily: fonts.heading, color: colors.primaryDark },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  resultTitle: { flex: 1, fontSize: 15, color: colors.ink },
});
