import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { cancelDeepClean, deepCandidates, deepProgress, startDeepClean } from '@/db/deepClean';
import { useAbsences, useMembers, useTaskViews } from '@/db/hooks';
import { onVacation } from '@/domain/absences';
import { addDays, formatShortDay as formatShort, type ISODate } from '@/domain/dates';
import { DEEP_WEEKS, minutesLabel, planDeep } from '@/domain/deepClean';
import { forecastTasks } from '@/domain/forecast';
import { useToday } from '@/lib/useToday';
import { useBusyDays } from '@/calendar/busyDays';
import { toForecastTask } from '@/ui/calendar/model';
import { Button, Card, Chip, FieldLabel } from '@/ui/components';
import { alertSheet } from '@/ui/confirm';
import { colors, radius, spacing } from '@/ui/theme';

/**
 * Limpieza a fondo (0.97, lienzo de UX 32, LF1 A): eliges habitaciones y semanas y se reparte
 * lo «a fondo» en los días con menos carga. Mientras dura, se ve cómo va.
 */
export default function AFondo() {
  const today = useToday();
  const { views } = useTaskViews(today);
  const absences = useAbsences();
  const people = useMembers();
  const busy = useBusyDays(today, 42);
  const candidates = useMemo(() => deepCandidates(db), [views]);
  const progress = useMemo(() => deepProgress(db, today), [views, today]);
  const roomIds = [...new Set(candidates.map((c) => c.roomId))];
  // De entrada, cocina y baños (lo que más se nota).
  const [chosen, setChosen] = useState<string[] | null>(null);
  const picked =
    chosen ??
    roomIds.filter((id) => {
      const name = candidates.find((c) => c.roomId === id)?.roomName.toLowerCase() ?? '';
      return name.includes('cocina') || name.includes('baño') || name.includes('aseo');
    });
  const [weeks, setWeeks] = useState<number>(4);

  const load = useMemo(() => {
    const occ = forecastTasks(views.map(toForecastTask), today, addDays(today, 41), today, {
      absences,
      memberIds: people.map((p) => p.id),
    });
    const map = new Map<ISODate, number>();
    for (const o of occ) map.set(o.date, (map.get(o.date) ?? 0) + o.estMinutes);
    return map;
  }, [views, today, absences, people]);

  const items = candidates.filter((c) => picked.includes(c.roomId));
  const plan = planDeep(
    items,
    weeks,
    today,
    (d) => load.get(d) ?? 0,
    (d) => onVacation(absences, d) !== null || busy.full.has(d),
  );
  const total = items.reduce((s, i) => s + i.minutes, 0);

  if (progress) {
    const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={{ gap: spacing.sm }}>
          <Text style={styles.strong}>
            {progress.done} de {progress.total} · semana {progress.week} de {progress.weeks}
          </Text>
          <View style={styles.bar} accessibilityLabel={`${pct} % hecho`}>
            <View style={[styles.fill, { width: `${pct}%` }]} />
          </View>
          <Text style={styles.help}>
            Son tareas normales: salen en Hoy el día que tocan y se reparten. Lo que no se hace en
            su semana pasa a la siguiente.
          </Text>
        </Card>
        {progress.items.map((i) => (
          <View key={i.id} style={styles.row}>
            <Text style={[styles.item, i.done && styles.done]}>
              {i.done ? '✓ ' : ''}
              {i.title}
            </Text>
            <Text style={styles.help}>
              {formatShort(i.due)} · {i.minutes} min
            </Text>
          </View>
        ))}
        <Button
          label="Dejar el plan"
          variant="secondary"
          onPress={() =>
            alertSheet('Dejar el plan', 'Se quitan las tareas que faltan; lo hecho se queda.', [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Dejar el plan',
                style: 'destructive',
                onPress: () => {
                  cancelDeepClean(db, new Date());
                  router.back();
                },
              },
            ])
          }
        />
      </ScrollView>
    );
  }

  const weeksOf = [...new Set(plan.map((p) => p.week))].sort((a, b) => a - b);
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.help}>
        Lo que no está en el día a día (horno, juntas, cristales por fuera…), repartido en unas
        semanas, en los días con menos carga
        {busy.enabled ? ' y sin tus días llenos' : ''}.
      </Text>
      <Card style={{ gap: spacing.md }}>
        <FieldLabel>Habitaciones</FieldLabel>
        <View style={styles.wrap}>
          {roomIds.map((id) => {
            const name = candidates.find((c) => c.roomId === id)?.roomName ?? '';
            const on = picked.includes(id);
            return (
              <Chip
                key={id}
                label={name}
                selected={on}
                onPress={() => setChosen(on ? picked.filter((x) => x !== id) : [...picked, id])}
              />
            );
          })}
        </View>
        <FieldLabel>En cuántas semanas</FieldLabel>
        <View style={styles.wrap}>
          {DEEP_WEEKS.map((n) => (
            <Chip
              key={n}
              label={`${n} semanas`}
              selected={weeks === n}
              onPress={() => setWeeks(n)}
            />
          ))}
        </View>
      </Card>
      <Text style={styles.strong}>
        {items.length
          ? `${items.length} tareas · ${minutesLabel(total)} · unos ${Math.round(total / weeks)} min por semana`
          : 'Elige al menos una habitación'}
      </Text>
      {weeksOf.map((w) => (
        <View key={w} style={{ gap: 2 }}>
          <Text style={styles.week}>Semana {w}</Text>
          {plan
            .filter((p) => p.week === w)
            .map((p) => (
              <View key={p.key} style={styles.row}>
                <Text style={styles.item}>
                  {p.title} · {candidates.find((c) => c.key === p.key)?.roomName}
                </Text>
                <Text style={styles.help}>
                  {formatShort(p.date)} · {p.minutes} min
                </Text>
              </View>
            ))}
        </View>
      ))}
      <Button
        label="Empezar el plan"
        disabled={plan.length === 0}
        onPress={() => {
          startDeepClean(db, plan, weeks, today, new Date());
          router.back();
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 60 },
  help: { fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  strong: { fontSize: 15, fontWeight: '700', color: colors.ink },
  week: { fontSize: 13, fontWeight: '800', color: colors.primary, marginTop: spacing.sm },
  item: { flex: 1, fontSize: 14, color: colors.ink },
  done: { textDecorationLine: 'line-through', color: colors.textSecondary },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 32 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  bar: { height: 8, borderRadius: radius.sm, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: 8, backgroundColor: colors.primary },
});
