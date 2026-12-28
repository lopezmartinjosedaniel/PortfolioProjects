import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useActiveTimer, useMe, useMembers, useTaskViews } from '@/db/hooks';
import { splitByAssignee } from '@/db/views';
import { formatRelativeDay } from '@/domain/dates';
import {
  BUDGET_OPTIONS,
  budgetCandidates,
  pickBatch,
  tasksOfTimeRun,
  timeRunId,
} from '@/domain/timeBudget';
import { useToday } from '@/lib/useToday';
import { Button, EmptyState, ProgressBar } from '@/ui/components';
import { Recorrido } from '@/ui/Recorrido';
import { Segmented } from '@/ui/Segmented';
import { colors, fonts, radius, spacing, heading, fitLines } from '@/ui/theme';

type Minutes = `${(typeof BUDGET_OPTIONS)[number]}`;

/**
 * «Tengo X minutos» (0.63): eliges el tiempo, Hogarín llena la tanda con lo más urgente que
 * cabe (se puede sacar o volver a meter cada tarea) y la recorre con el temporizador.
 */
export default function Tanda() {
  const params = useLocalSearchParams<{ min?: string }>();
  const today = useToday();
  const me = useMe();
  const people = useMembers();
  const timer = useActiveTimer();
  const { views } = useTaskViews(today);
  const initial = BUDGET_OPTIONS.find((m) => String(m) === params.min) ?? 15;
  const [minutes, setMinutes] = useState<number>(initial);
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  // Tanda en marcha: la de este recorrido, o la que se dejó a medias con el temporizador.
  const resumed = tasksOfTimeRun(timer?.routineId);
  const [run, setRun] = useState<{ id: string; ids: string[] } | null>(
    resumed && timer ? { id: timer.routineId!, ids: resumed } : null,
  );

  const shared = people.length > 1;
  const candidates = useMemo(
    () => budgetCandidates(splitByAssignee(views, shared ? (me?.id ?? null) : null).mine, today),
    [views, shared, me, today],
  );
  const { rows, chosen, used } = pickBatch(candidates, minutes, removed);

  if (run) {
    return (
      <Recorrido
        runId={run.id}
        title="Tu tanda"
        pending={run.ids}
        views={views}
        what="la tanda"
        emptyBody="No queda nada de la tanda por hacer."
      />
    );
  }

  const toggle = (id: string) =>
    setRemoved((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const statusText = (status: string, due: string) =>
    status === 'overdue' ? 'vencida' : status === 'today' ? 'hoy' : formatRelativeDay(due, today);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: 'Tengo X minutos' }} />
      <View style={{ gap: spacing.xs }}>
        <Text style={styles.kicker}>Hogarín elige lo más urgente que cabe</Text>
        <Text style={styles.title}>¿Cuánto tiempo tienes?</Text>
      </View>
      <Segmented<Minutes>
        label="Minutos"
        options={BUDGET_OPTIONS.map((m) => ({ value: `${m}` as Minutes, label: `${m} min` }))}
        value={`${minutes}` as Minutes}
        onChange={(v) => {
          setMinutes(Number(v));
          setRemoved(new Set());
        }}
      />
      {candidates.length === 0 ? (
        <EmptyState
          title="Nada pendiente"
          body="No hay nada vencido, para hoy ni para los próximos días. ¡Disfruta del tiempo!"
        />
      ) : (
        <>
          <View style={{ gap: spacing.xs }}>
            <View style={styles.sumRow}>
              <Text style={styles.sumText}>
                {chosen.length} {chosen.length === 1 ? 'tarea' : 'tareas'} en la tanda
              </Text>
              <Text style={styles.muted}>
                {used} de {minutes} min
              </Text>
            </View>
            <ProgressBar value={used / minutes} />
          </View>
          <View style={styles.list}>
            {rows.map(({ task, state }, i) => {
              const inRun = state === 'in';
              const extra = state === 'removed' ? ' · sacada' : state === 'out' ? ' · no cabe' : '';
              return (
                <Pressable
                  key={task.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: inRun }}
                  accessibilityLabel={`${task.title}, ${task.estMinutes} minutos${extra}`}
                  onPress={() => toggle(task.id)}
                  style={({ pressed }) => [
                    styles.row,
                    i > 0 && styles.divider,
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Ionicons
                    name={inRun ? 'checkmark-circle' : 'ellipse-outline'}
                    size={24}
                    color={inRun ? colors.primary : colors.control}
                  />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[styles.rowTitle, !inRun && styles.off]}
                      numberOfLines={fitLines(1)}
                    >
                      {task.title}
                    </Text>
                    <Text
                      style={[styles.meta, task.status === 'overdue' && styles.overdue]}
                      numberOfLines={fitLines(1)}
                    >
                      {task.roomName} · {statusText(task.status, task.due)}
                      {extra}
                    </Text>
                  </View>
                  <Text style={styles.min}>{task.estMinutes}′</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.muted}>
            Toca una tarea para sacarla de la tanda; entra la siguiente que quepa.
          </Text>
          <Button
            label={chosen.length ? `Empezar · ${used} min` : 'Nada cabe: elige más tiempo'}
            disabled={chosen.length === 0}
            onPress={() => {
              const ids = chosen.map((t) => t.id);
              setRun({ id: timeRunId(ids), ids });
            }}
          />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl * 2 },
  kicker: { fontSize: 13, color: colors.textSecondary },
  title: {
    fontSize: heading(26),
    lineHeight: heading(31),
    fontFamily: fonts.heading,
    color: colors.ink,
  },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between' },
  sumText: { fontSize: 14, fontWeight: '700', color: colors.ink },
  muted: { fontSize: 13, color: colors.textSecondary },
  list: { backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden' },
  row: {
    minHeight: 56,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  rowTitle: { fontSize: 15, fontWeight: '600', color: colors.ink },
  off: { color: colors.textSecondary },
  meta: { fontSize: 12, color: colors.textSecondary },
  overdue: { color: colors.dangerText },
  min: { fontSize: 13, fontWeight: '700', color: colors.textSecondary },
});
