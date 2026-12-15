import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import type { TaskView } from '@/db/views';
import { frequencyLabel } from '@/domain/schedule';
import { formatTime } from '@/domain/time';
import { parseRecurrence, recurrenceLabel } from '@/domain/recurrence';
import { stepsLabel, type StepProgress } from '@/domain/steps';

import { IconButton, ProgressBar, urgencyColor } from './components';
import { MemberBadge, type Assignee } from './MemberBadge';
import { colors, radius, spacing } from './theme';

type Props = {
  task: TaskView;
  onToggle: () => void;
  onPostpone?: () => void;
  onTimer?: () => void;
  onOpen?: () => void;
  /** Quién la tiene (solo se muestra si el hogar es compartido). */
  assignee?: Assignee | null;
  /** Línea extra (p. ej. «Se la has pedido a Luis»). */
  note?: string | null;
  /** Tarea de compra: añade un botón que abre la lista (Bring!). */
  onShop?: () => void;
  /** Progreso de sus pasos (HU4.6), si tiene. */
  steps?: StepProgress;
  /** Se está marcando como hecha: enseña el ✓ con una animación antes de moverse. */
  completing?: boolean;
};

/** «2 días después» · «el mismo día». */
export function waitLabel(days: number): string {
  return days === 0 ? 'el mismo día' : days === 1 ? '1 día después' : `${days} días después`;
}

/** «2 días después de «Lavadora de color»». */
export function afterLabel(days: number, title: string): string {
  return days === 0 ? `el mismo día que «${title}»` : `${waitLabel(days)} de «${title}»`;
}

export function taskMeta(task: TaskView): string {
  if (task.doneTodayId) return `${task.roomName} · hecha hoy`;
  if (task.status === 'overdue') {
    const days = task.overdueDays === 1 ? 'ayer' : `hace ${task.overdueDays} días`;
    return `Vencida ${days} · ${task.roomName}`;
  }
  const pinned =
    task.pinnedDate === task.due && task.pinnedMinutes !== null
      ? ` · a las ${formatTime(task.pinnedMinutes)}`
      : '';
  const pattern = parseRecurrence(task.recurrence);
  const how = task.afterTitle
    ? afterLabel(task.afterDays, task.afterTitle)
    : pattern
      ? recurrenceLabel(pattern)
      : task.oneOff
        ? task.pinnedDate
          ? 'una vez'
          : 'una vez, sin fecha'
        : frequencyLabel(task.frequencyDays);
  return `${task.roomName} · ${how} · ~${task.estMinutes} min${pinned}`;
}

export function TaskRow({
  task,
  onToggle,
  onPostpone,
  onTimer,
  onOpen,
  assignee,
  note,
  onShop,
  steps,
  completing = false,
}: Props) {
  const done = task.doneTodayId !== null;
  const checked = done || completing;
  const [pop] = useState(() => new Animated.Value(1));
  const [fade] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!completing) {
      fade.setValue(1);
      return;
    }
    pop.setValue(0.6);
    Animated.parallel([
      Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 14 }),
      Animated.timing(fade, { toValue: 0.45, duration: 300, useNativeDriver: true }),
    ]).start();
  }, [completing, pop, fade]);
  const overdue = !done && task.status === 'overdue';
  return (
    <Animated.View style={[styles.row, { opacity: fade }]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={done ? `Deshacer: ${task.title}` : `Marcar como hecha: ${task.title}`}
        onPress={onToggle}
        disabled={completing}
        hitSlop={8}
      >
        <Animated.View
          style={[
            styles.check,
            checked ? styles.checkOn : styles.checkOff,
            { transform: [{ scale: pop }] },
          ]}
        >
          {checked && <Ionicons name="checkmark" size={18} color={colors.surface} />}
        </Animated.View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Editar ${task.title}`}
        onPress={onOpen}
        style={styles.body}
      >
        <Text style={[styles.title, done && styles.titleDone]} numberOfLines={2}>
          {!done && task.pinnedDate === task.due && (
            <Ionicons
              name="pin"
              size={14}
              color={colors.primaryDark}
              accessibilityLabel="Planificada"
            />
          )}
          {!done && task.pinnedDate === task.due ? ' ' : ''}
          {task.title}
        </Text>
        <Text style={[styles.meta, overdue && { color: colors.danger }]}>
          {taskMeta(task)}
          {!done && steps && steps.total > 0 ? ` · ${stepsLabel(steps)}` : ''}
        </Text>
        {note && !done && <Text style={styles.note}>{note}</Text>}
        {!done && (
          <ProgressBar
            value={task.urgency}
            color={urgencyColor(task.urgency)}
            height={4}
            width={120}
          />
        )}
      </Pressable>
      {assignee && <MemberBadge who={assignee} />}
      {!done && (onShop || onTimer || onPostpone) && (
        <View style={styles.actions}>
          {onShop && (
            <IconButton icon="cart-outline" label="Abrir la lista de la compra" onPress={onShop} />
          )}
          {onTimer && (
            <IconButton
              icon="stopwatch-outline"
              label={`Cronometrar ${task.title}`}
              onPress={onTimer}
            />
          )}
          {onPostpone && (
            <IconButton
              icon="calendar-outline"
              label={`Aplazar ${task.title}`}
              onPress={onPostpone}
            />
          )}
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: spacing.sm },
  row: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingLeft: 14,
    paddingRight: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  check: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  checkOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  checkOff: { backgroundColor: colors.surface, borderColor: colors.control },
  body: { flex: 1, gap: 4, minHeight: 44, justifyContent: 'center' },
  title: { fontSize: 15, fontWeight: '600', color: colors.ink },
  titleDone: { color: colors.textSecondary, textDecorationLine: 'line-through' },
  meta: { fontSize: 12, color: colors.textSecondary },
  note: { fontSize: 12, fontWeight: '600', color: colors.primaryDark },
});
