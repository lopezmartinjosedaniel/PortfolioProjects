import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { RoutineView, TaskView } from '@/db/views';
import type { Density } from '@/domain/density';
import { formatLongDate, type ISODate } from '@/domain/dates';
import type { Occurrence } from '@/domain/forecast';
import type { HistoryRecord } from '@/domain/stats';
import { formatTime } from '@/domain/time';

import { Button, Card, CollapsibleSection } from '../components';
import { MemberBadge, type Assignee } from '../MemberBadge';
import { colors, fonts, radius, spacing, heading } from '../theme';
import { sumMinutes, type Member } from './model';

type Props = {
  /** Tamaño de las filas, el de Hoy (0.77). */
  density?: Density;
  day: ISODate;
  today: ISODate;
  done: HistoryRecord[];
  planned: Occurrence[];
  routines: RoutineView[];
  views: Map<string, TaskView>;
  people: Member[];
  /** Apartados plegados ('done', 'planned') y cómo cambiarlos (0.51). */
  collapsed?: ReadonlySet<string>;
  onToggle?: (key: string) => void;
  /** Solo las filas, sin título, apartados ni botones: para «Todo el mes» (0.116, CM1 B). */
  bare?: boolean;
};

function localTime(iso: string): string {
  const d = new Date(iso);
  return formatTime(d.getHours() * 60 + d.getMinutes());
}

/** Lo hecho y lo previsto de un día (espec. HU12.1 y HU12.2). */
export function DayDetail({
  day,
  today,
  done,
  planned,
  routines,
  views,
  people,
  collapsed,
  onToggle,
  density = 'comoda',
  bare = false,
}: Props) {
  // Compacta y mínima (0.77, DE7): cada registro en sus dos líneas, sin saltos.
  const comfy = density === 'comoda';
  const shared = people.length > 1;
  const person = (id: string): Assignee | null => {
    const p = people.find((m) => m.id === id);
    return p ? { name: p.name, color: p.color } : null;
  };
  const showPlanned = day >= today;
  const doneRows = (
    <>
      {done.map((r) => {
        const who: (Assignee | null)[] = r.isJoint ? ['joint'] : r.memberIds.map(person);
        return (
          <Pressable
            key={r.id}
            accessibilityRole="button"
            accessibilityLabel={`${r.title}, ${r.minutes} minutos`}
            accessibilityHint="Corregir quién la hizo o los minutos, o borrarla"
            onPress={() => router.push({ pathname: '/registro', params: { id: r.id, date: day } })}
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.time}>{localTime(r.completedAt)}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={comfy ? undefined : 1}>
                {r.title}
              </Text>
              <Text style={styles.meta} numberOfLines={comfy ? undefined : 1}>
                {r.roomName} · {r.minutes} min{r.timed ? ' cronometrados' : ' (estimado)'}
              </Text>
            </View>
            {r.timed && (
              <Ionicons name="stopwatch-outline" size={16} color={colors.textSecondary} />
            )}
            {shared && who.map((w, i) => w && <MemberBadge key={i} who={w} />)}
          </Pressable>
        );
      })}
    </>
  );
  const plannedRows = (
    <>
      {routines.map((r) => (
        <Pressable
          key={r.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/rutina/[id]', params: { id: r.id } })}
          style={[styles.row, styles.routine]}
        >
          <Text style={styles.time}>
            {r.timeMinutes !== null ? formatTime(r.timeMinutes) : '—'}
          </Text>
          <Ionicons name="repeat" size={16} color={colors.primaryDark} />
          <View style={{ flex: 1 }}>
            <Text style={styles.title} numberOfLines={comfy ? undefined : 1}>
              {r.name}
            </Text>
            <Text style={styles.meta} numberOfLines={comfy ? undefined : 1}>
              Rutina · {r.tasks.length} {r.tasks.length === 1 ? 'tarea' : 'tareas'}
            </Text>
          </View>
        </Pressable>
      ))}
      {planned.length === 0 && routines.length === 0 && (
        <Text style={styles.empty}>Nada previsto.</Text>
      )}
      {planned.map((o) => {
        const v = views.get(o.taskId);
        if (!v) return null;
        const who: Assignee | null =
          o.who.kind === 'joint'
            ? 'joint'
            : o.who.kind === 'member'
              ? person(o.who.memberId)
              : null;
        return (
          <Pressable
            key={`${o.taskId}-${o.date}`}
            accessibilityRole="button"
            accessibilityLabel={`Planificar ${v.title}`}
            onPress={() =>
              router.push({ pathname: '/planificar', params: { task: v.id, date: day } })
            }
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.time}>
              {o.timeMinutes !== null ? formatTime(o.timeMinutes) : '—'}
            </Text>
            {o.pinned && (
              <Ionicons
                name="pin"
                size={15}
                color={colors.primaryDark}
                accessibilityLabel="Planificada"
              />
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={comfy ? undefined : 1}>
                {v.title}
              </Text>
              <Text
                style={[styles.meta, o.overdue && { color: colors.danger }]}
                numberOfLines={comfy ? undefined : 1}
              >
                {o.overdue ? 'Vencida · ' : ''}
                {v.roomName} · ~{o.estMinutes} min
                {shared && o.who.kind === 'rotation' ? ' · por rotación' : ''}
              </Text>
            </View>
            {shared && who && <MemberBadge who={who} />}
          </Pressable>
        );
      })}
    </>
  );

  if (bare) {
    return (
      <View style={{ gap: spacing.sm }}>
        {day <= today && done.length > 0 && doneRows}
        {showPlanned && plannedRows}
      </View>
    );
  }

  return (
    <View style={{ gap: spacing.md }}>
      <Text accessibilityRole="header" style={styles.dayTitle}>
        {formatLongDate(day)}
      </Text>

      {day <= today && (
        <CollapsibleSection
          title="Hecho"
          count={done.length}
          detail={`${sumMinutes(done)} min`}
          collapsed={collapsed?.has('done') ?? false}
          onToggle={() => onToggle?.('done')}
        >
          {done.length === 0 && <Text style={styles.empty}>Nada registrado.</Text>}
          {doneRows}
          <Button
            label="+ Apuntar algo que se hizo"
            variant="secondary"
            onPress={() => router.push({ pathname: '/registro', params: { date: day } })}
          />
        </CollapsibleSection>
      )}

      {showPlanned && (
        <CollapsibleSection
          title={day === today ? 'Queda' : 'Previsto'}
          count={planned.length}
          detail={`${sumMinutes(planned)} min`}
          collapsed={collapsed?.has('planned') ?? false}
          onToggle={() => onToggle?.('planned')}
        >
          {plannedRows}
          <Button
            label="+ Planificar aquí"
            variant="secondary"
            onPress={() => router.push({ pathname: '/planificar', params: { date: day } })}
          />
        </CollapsibleSection>
      )}
    </View>
  );
}

export function DaySummary({
  lines,
  children,
}: {
  lines: { label: string; value: string; color?: string | 'joint' }[];
  children?: React.ReactNode;
}) {
  return (
    <Card style={{ gap: spacing.sm }}>
      {lines.map((l) => (
        <View key={l.label} style={styles.summaryLine}>
          {l.color && (
            <View
              style={[
                styles.swatch,
                { backgroundColor: l.color === 'joint' ? colors.both : l.color },
              ]}
            />
          )}
          <Text style={[styles.meta, { flex: 1 }]}>{l.label}</Text>
          <Text style={styles.title}>{l.value}</Text>
        </View>
      ))}
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  dayTitle: { fontSize: heading(18), fontFamily: fonts.heading, color: colors.ink },
  row: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  routine: { backgroundColor: colors.primarySoft },
  time: { width: 44, fontSize: 13, fontWeight: '700', color: colors.inkMuted },
  title: { fontSize: 15, fontWeight: '600', color: colors.ink },
  meta: { fontSize: 12, color: colors.textSecondary },
  empty: { fontSize: 13, color: colors.textSecondary },
  summaryLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  swatch: { width: 10, height: 10, borderRadius: 5 },
});
