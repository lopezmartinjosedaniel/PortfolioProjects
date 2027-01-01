import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useMembers, useTaskViews } from '@/db/hooks';
import { pinPlan, restorePins, type PinBackup } from '@/db/planning';
import { addDays, formatLongDate, formatRelativeDay } from '@/domain/dates';
import { initialVisitOffset, VISIT_MAX_DAYS, visitPlan, type VisitScope } from '@/domain/visitPlan';
import { useToday } from '@/lib/useToday';
import { Button, EmptyState } from '@/ui/components';
import { MemberBadge, rowBadge } from '@/ui/MemberBadge';
import { Segmented } from '@/ui/Segmented';
import { colors, fonts, radius, spacing, heading, fitLines } from '@/ui/theme';

/**
 * «Visitas en casa» (0.63): eliges el día y las zonas; Hogarín reparte en los días anteriores
 * lo que hay que dejar listo y lo fija en el calendario de una vez (se puede deshacer).
 */
export default function Visitas() {
  const today = useToday();
  const people = useMembers();
  const { views, roomViews } = useTaskViews(today);
  // Desde Calendario › «¿Viene alguien?» (0.106, MV1 A) llega el día elegido.
  const { day } = useLocalSearchParams<{ day?: string }>();
  const [offset, setOffset] = useState(() => initialVisitOffset(day, today));
  const [scope, setScope] = useState<VisitScope>('comunes');
  const [saved, setSaved] = useState<PinBackup[] | null>(null);
  const visit = addDays(today, offset);

  const roomTypes = useMemo(() => new Map(roomViews.map((r) => [r.id, r.type])), [roomViews]);
  const plan = useMemo(
    () => visitPlan({ views, today, visit, scope, roomTypes }),
    [views, today, visit, scope, roomTypes],
  );
  const total = plan.reduce((n, d) => n + d.items.length, 0);

  const dayLabel = (date: string) => {
    const rel = formatRelativeDay(date, today);
    return rel.startsWith('el ')
      ? formatLongDate(date).split(',')[0]
      : rel[0].toUpperCase() + rel.slice(1);
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: 'Visitas en casa' }} />
      <View style={{ gap: spacing.xs }}>
        <Text style={styles.kicker}>Preparar la casa para una fecha</Text>
        <Text style={styles.title}>¿Cuándo vienen?</Text>
      </View>
      {saved ? (
        <View style={styles.saved} accessibilityLiveRegion="polite">
          <Ionicons name="checkmark-circle" size={24} color={colors.primary} />
          <Text style={styles.savedText}>
            {saved.length} {saved.length === 1 ? 'tarea fijada' : 'tareas fijadas'} hasta{' '}
            {formatRelativeDay(visit, today)}. Las verás en Hoy y en el calendario.
          </Text>
        </View>
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.days}
            accessibilityRole="radiogroup"
            accessibilityLabel="Día de la visita"
          >
            {Array.from({ length: VISIT_MAX_DAYS }, (_, i) => {
              const date = addDays(today, i);
              const selected = i === offset;
              return (
                <Pressable
                  key={date}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={formatLongDate(date)}
                  onPress={() => setOffset(i)}
                  style={[styles.day, selected && styles.daySelected]}
                >
                  <Text style={[styles.dayName, selected && styles.dayNameSelected]}>
                    {dayLabel(date)}
                  </Text>
                  <Text style={styles.daySub}>{date.slice(8).replace(/^0/, '')}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <Segmented<VisitScope>
            label="Qué preparar"
            options={[
              { value: 'comunes', label: 'Zonas comunes' },
              { value: 'toda', label: 'Toda la casa' },
            ]}
            value={scope}
            onChange={setScope}
          />
        </>
      )}

      {total === 0 ? (
        <EmptyState
          title="Todo listo"
          body="No hay nada que toque antes de esa fecha en esas zonas. ¡La casa ya está a punto!"
        />
      ) : (
        plan.map((day) => (
          <View key={day.date} style={{ gap: spacing.sm }}>
            <Text style={styles.group}>
              {formatLongDate(day.date).toUpperCase()}
              {day.date === visit && offset > 0 ? ', ANTES DE QUE LLEGUEN' : ''} · {day.minutes} MIN
            </Text>
            <View style={styles.card}>
              {day.items.map(({ task }, i) => {
                const who = rowBadge(task, people);
                return (
                  <View key={task.id} style={[styles.row, i > 0 && styles.divider]}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle} numberOfLines={fitLines(1)}>
                        {task.title}
                      </Text>
                      <Text style={styles.meta} numberOfLines={fitLines(1)}>
                        {task.roomName} · {task.estMinutes} min
                      </Text>
                    </View>
                    {who && <MemberBadge who={who} />}
                  </View>
                );
              })}
            </View>
          </View>
        ))
      )}

      {total > 0 &&
        (saved ? (
          <Button
            label="Deshacer"
            variant="secondary"
            onPress={() => {
              restorePins(db, saved, new Date());
              setSaved(null);
            }}
          />
        ) : (
          <Button
            label={`Fijar ${total} ${total === 1 ? 'tarea' : 'tareas'} en el calendario`}
            onPress={() =>
              setSaved(
                pinPlan(
                  db,
                  plan.flatMap((d) => d.items.map((i) => ({ taskId: i.task.id, date: i.date }))),
                  today,
                  new Date(),
                ),
              )
            }
          />
        ))}
      <Text style={styles.help}>
        Entra lo que toca antes de la visita y lo que tocaría en los 3 días siguientes. Lo largo va
        antes y lo rápido, el mismo día. Quien hace cada tarea es quien le toca por turno.
      </Text>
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
  days: { gap: spacing.sm },
  day: {
    width: 76,
    minHeight: 56,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  daySelected: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  dayName: { fontSize: 13, fontWeight: '700', color: colors.ink },
  dayNameSelected: { color: colors.primaryDark },
  daySub: { fontSize: 12, color: colors.textSecondary },
  group: { fontSize: 12, fontWeight: '700', color: colors.textSecondary, letterSpacing: 0.3 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden' },
  row: {
    minHeight: 52,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  rowTitle: { fontSize: 15, fontWeight: '600', color: colors.ink },
  meta: { fontSize: 12, color: colors.textSecondary },
  saved: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  savedText: { flex: 1, fontSize: 14, lineHeight: 20, color: colors.ink },
  help: { fontSize: 13, lineHeight: 19, color: colors.textSecondary },
});
