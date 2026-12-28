import Ionicons from '@expo/vector-icons/Ionicons';
import { seasonReturn } from '@/domain/season';
import { Pressable, StyleSheet, Text, View, type HostInstance } from 'react-native';

import { inRoom, type TaskView } from '@/db/views';
import { overdueText } from '@/domain/calm';
import { formatRelativeDay, type ISODate } from '@/domain/dates';

import { IconButton, urgencyColor } from './components';
import { MemberBadge, type Assignee } from './MemberBadge';
import { isCalm } from './calm';
import { taskHow } from './TaskRow';
import { colors, radius, spacing, fitLines } from './theme';

/** Ajuste local: «list» enseña Habitaciones como lista de tareas (0.45). */
export const ROOMS_VIEW_KEY = 'ui.roomsView';

type Room = { id: string; name: string; pending?: number };

type Props = {
  rooms: Room[];
  tasks: TaskView[];
  today: ISODate;
  /** Quién la tiene (solo en un hogar compartido). */
  assigneeOf?: (t: TaskView) => Assignee | null;
  onOpen: (taskId: string) => void;
  onEdit: (taskId: string) => void;
  onAdd: (roomId: string) => void;
  /** «Hacer lo urgente» de una habitación con algo pendiente. */
  onUrgent?: (roomId: string) => void;
  /** Ancla de la primera habitación (tutorial). */
  firstRef?: (view: HostInstance | null) => void;
  /**
   * Elegir varias (0.92, QB3): con `selected` (aunque esté vacía) tocar una tarea la elige o la
   * quita; mantener pulsada una tarea llama a `onSelect` para empezar a elegir.
   */
  selected?: string[] | null;
  onSelect?: (taskId: string) => void;
};

/** Cuándo toca, en pocas palabras, para la lista de Habitaciones. */
export function whenLabel(t: TaskView, today: ISODate): string {
  if (t.doneTodayId) return 'Hecha hoy';
  // Temporada y pausa (0.94, QC1).
  if (t.paused) return 'En pausa';
  if (t.offSeason && t.season) return `Fuera de temporada · ${seasonReturn(today, t.season)}`;
  if (t.waiting) return 'Espera a otra';
  if (t.status === 'overdue') {
    return overdueText(t.overdueDays, isCalm(), today, t.due);
  }
  if (t.postponedUntil && t.postponedUntil > today) {
    return `Aplazada a ${formatRelativeDay(t.postponedUntil, today)}`;
  }
  const when = formatRelativeDay(t.due, today);
  return when.charAt(0).toUpperCase() + when.slice(1);
}

/** Orden dentro de una habitación: lo que antes toca, primero; lo hecho hoy, al final. */
function byDue(a: TaskView, b: TaskView) {
  const doneA = a.doneTodayId ? 1 : 0;
  const doneB = b.doneTodayId ? 1 : 0;
  return doneA - doneB || a.due.localeCompare(b.due) || a.title.localeCompare(b.title, 'es');
}

/**
 * Habitaciones como lista (0.45): todas las tareas de cada habitación sin entrar en cada
 * tarjeta. Tocar una abre su ficha; el lápiz, su formulario.
 */
export function RoomTaskList({
  rooms,
  tasks,
  today,
  assigneeOf,
  onOpen,
  onEdit,
  onAdd,
  onUrgent,
  firstRef,
  selected = null,
  onSelect,
}: Props) {
  const selecting = selected !== null;
  return (
    <View style={{ gap: spacing.lg }}>
      {rooms.map((room, i) => {
        const list = tasks.filter((t) => inRoom(t, room.id)).sort(byDue);
        return (
          <View key={room.id} ref={i === 0 ? firstRef : undefined} style={styles.room}>
            <View style={styles.roomHead}>
              <Text accessibilityRole="header" style={styles.roomName} numberOfLines={fitLines(1)}>
                {room.name}
              </Text>
              <Text style={styles.count}>
                {list.length === 1 ? '1 tarea' : `${list.length} tareas`}
              </Text>
            </View>
            {onUrgent && (room.pending ?? 0) > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Hacer lo urgente en ${room.name}`}
                onPress={() => onUrgent(room.id)}
                hitSlop={6}
                style={({ pressed }) => [styles.urgent, pressed && { opacity: 0.7 }]}
              >
                <Ionicons name="play" size={12} color={colors.primaryDark} />
                <Text style={styles.urgentText}>Hacer lo urgente</Text>
              </Pressable>
            )}
            {list.length === 0 && <Text style={styles.empty}>Sin tareas todavía.</Text>}
            {list.map((t) => {
              const when = whenLabel(t, today);
              const how = `${taskHow(t)} · ~${t.estMinutes} min`;
              const who = assigneeOf?.(t) ?? null;
              const isSel = selected?.includes(t.id) ?? false;
              return (
                <View key={t.id} style={styles.row}>
                  {selecting ? (
                    <Ionicons
                      name={isSel ? 'checkmark-circle' : 'ellipse-outline'}
                      size={24}
                      color={isSel ? colors.primary : colors.textSecondary}
                    />
                  ) : (
                    <View
                      style={[
                        styles.dot,
                        {
                          backgroundColor: t.doneTodayId
                            ? colors.border
                            : urgencyColor(t.urgency, t.status === 'overdue' && !isCalm()),
                        },
                      ]}
                    />
                  )}
                  <Pressable
                    accessibilityRole={selecting ? 'checkbox' : 'button'}
                    accessibilityState={selecting ? { checked: isSel } : undefined}
                    accessibilityLabel={`${t.title}. ${when}. ${how}`}
                    accessibilityHint={
                      selecting
                        ? undefined
                        : onSelect
                          ? 'Abre la tarea. Mantén pulsado para elegir varias'
                          : 'Abre la tarea'
                    }
                    onPress={() => (selecting && onSelect ? onSelect(t.id) : onOpen(t.id))}
                    onLongPress={onSelect && !selecting ? () => onSelect(t.id) : undefined}
                    style={({ pressed }) => [styles.body, pressed && { opacity: 0.7 }]}
                  >
                    <Text
                      style={[styles.title, t.doneTodayId ? styles.titleDone : null]}
                      numberOfLines={fitLines(2)}
                    >
                      {t.title}
                    </Text>
                    <Text style={styles.meta} numberOfLines={fitLines(2)}>
                      {when} · {how}
                    </Text>
                  </Pressable>
                  {who && <MemberBadge who={who} />}
                  {!selecting && (
                    <IconButton
                      icon="create-outline"
                      label={`Editar «${t.title}»`}
                      onPress={() => onEdit(t.id)}
                    />
                  )}
                </View>
              );
            })}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Añadir tarea en ${room.name}`}
              onPress={() => onAdd(room.id)}
              hitSlop={4}
              style={({ pressed }) => [styles.add, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name="add" size={18} color={colors.primary} />
              <Text style={styles.addText}>Añadir tarea</Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  room: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
  },
  roomHead: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm, marginBottom: 2 },
  roomName: { flex: 1, fontSize: 17, fontWeight: '700', color: colors.ink },
  count: { fontSize: 13, color: colors.textSecondary },
  urgent: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.primarySoft,
  },
  urgentText: { fontSize: 12, fontWeight: '600', color: colors.primaryDark },
  empty: { fontSize: 13, color: colors.textSecondary, paddingVertical: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  body: { flex: 1, paddingVertical: 6, gap: 2 },
  title: { fontSize: 15, fontWeight: '600', color: colors.ink },
  titleDone: { color: colors.textSecondary, textDecorationLine: 'line-through' },
  meta: { fontSize: 12, color: colors.textSecondary },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
    alignSelf: 'flex-start',
  },
  addText: { fontSize: 14, fontWeight: '600', color: colors.primary },
});
