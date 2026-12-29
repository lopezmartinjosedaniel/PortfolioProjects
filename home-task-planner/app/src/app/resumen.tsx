import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useAbsences, useExtraWork, useHistory, useMembers, useTaskViews } from '@/db/hooks';
import { thankedRecords } from '@/db/thanks';
import { thanksSummary } from '@/domain/thanks';
import { formatWeek, startOfWeek } from '@/domain/calendar';
import { addDays, type ISODate } from '@/domain/dates';
import { monthOf } from '@/domain/expenses';
import { extraByMember, titlesLine } from '@/domain/extraWork';
import { forecastTasks } from '@/domain/forecast';
import { inRange } from '@/domain/stats';
import { changeLabel, insights, percentChange } from '@/domain/statsPanel';
import { weeklySummary } from '@/domain/weekly';
import { useToday } from '@/lib/useToday';
import { toForecastTask } from '@/ui/calendar/model';
import { Button, Card, EmptyState, FieldLabel, SectionTitle } from '@/ui/components';
import { InsightsCard } from '@/ui/InsightsCard';
import { StackedBar } from '@/ui/StackedBar';
import { colors, fonts, radius, spacing, heading } from '@/ui/theme';

/** Resumen de una semana (pendientes F2): lo hecho, el reparto y lo que viene. */
export default function Resumen() {
  const today = useToday();
  const current = startOfWeek(today);
  const params = useLocalSearchParams<{ week?: string }>();
  const week: ISODate =
    params.week && /^\d{4}-\d{2}-\d{2}$/.test(params.week) && params.week <= current
      ? startOfWeek(params.week)
      : current;
  const isCurrent = week === current;

  const people = useMembers();
  const shared = people.length > 1;
  const memberIds = people.map((p) => p.id);
  const history = useHistory(addDays(week, -7), addDays(week, 6));
  const { views } = useTaskViews(today);
  const absences = useAbsences();
  const nextStart = addDays(current, 7);
  const next = isCurrent
    ? forecastTasks(views.map(toForecastTask), nextStart, addDays(nextStart, 6), today, {
        absences,
        memberIds,
      })
    : [];
  const s = weeklySummary(history, memberIds, week, next);
  // Lo que no se ve (0.99, QE1): lo apuntado con «Ya lo hice», aparte de las tareas.
  const extra = extraByMember(useExtraWork(week, addDays(week, 6)), week, addDays(week, 6));
  const overdue = views.filter((v) => v.status === 'overdue' && !v.doneTodayId).length;
  const diff = s.done.minutes - s.previousMinutes;
  // Cifras comparadas y frases de Hogarín (0.68), como en Estadísticas.
  const lines = insights(
    inRange(history, week, addDays(week, 6)),
    inRange(history, addDays(week, -7), addDays(week, -1)),
    shared,
  );
  const minutesChange = changeLabel(percentChange(s.done.minutes, s.previousMinutes));
  // Gracias recibidas esta semana (0.92, QB4): solo las mías y sin comparar con nadie.
  const me = people.find((p) => p.isMe);
  const thanksLine =
    shared && me
      ? thanksSummary(
          thankedRecords(db, me.id, week, addDays(week, 6)).flatMap((r) =>
            r.thanks.filter((id) => id !== me.id).map(() => ({ taskTitle: r.taskTitle })),
          ),
        )
      : null;

  const go = (w: ISODate) => router.setParams({ week: w });

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.nav}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Semana anterior"
          onPress={() => go(addDays(week, -7))}
          style={styles.arrow}
          hitSlop={8}
        >
          <Text style={styles.arrowText}>‹</Text>
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text accessibilityRole="header" style={styles.week}>
            {formatWeek(week)}
          </Text>
          <Text style={styles.help}>
            {isCurrent ? 'Esta semana, hasta hoy' : 'Semana completa'}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Semana siguiente"
          accessibilityState={{ disabled: isCurrent }}
          disabled={isCurrent}
          onPress={() => go(addDays(week, 7))}
          style={[styles.arrow, isCurrent && { opacity: 0.3 }]}
          hitSlop={8}
        >
          <Text style={styles.arrowText}>›</Text>
        </Pressable>
      </View>

      {s.done.count === 0 ? (
        <EmptyState
          title="Nada apuntado"
          body={
            isCurrent
              ? 'Esta semana aún no se ha marcado ninguna tarea como hecha.'
              : 'Esa semana no se marcó ninguna tarea como hecha.'
          }
        />
      ) : (
        <>
          <View style={styles.tiles}>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>{s.done.count}</Text>
              <Text style={styles.help}>tareas hechas</Text>
            </View>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>
                {s.done.minutes}
                <Text style={styles.tileUnit}> min</Text>
              </Text>
              <Text style={styles.help}>
                {s.previousMinutes === 0
                  ? 'la semana anterior, nada'
                  : diff === 0
                    ? 'igual que la anterior'
                    : `${diff > 0 ? '+' : '−'}${Math.abs(diff)} min que la anterior`}
              </Text>
              {minutesChange && (
                <Text
                  style={[
                    styles.change,
                    { color: diff >= 0 ? colors.primary : colors.warningText },
                  ]}
                >
                  {minutesChange}
                </Text>
              )}
            </View>
          </View>
          <InsightsCard lines={lines} />

          {shared && (
            <>
              <SectionTitle>Reparto</SectionTitle>
              <Card style={{ gap: spacing.md }}>
                <StackedBar
                  segments={[
                    ...people.map((p) => ({
                      key: p.id,
                      value: s.people.find((x) => x.id === p.id)?.alone ?? 0,
                      color: p.color,
                    })),
                    { key: 'joint', value: s.joint.minutes, color: colors.both },
                  ]}
                />
                {people.map((p) => {
                  const x = s.people.find((y) => y.id === p.id)!;
                  return (
                    <Line
                      key={p.id}
                      color={p.color}
                      label={p.name}
                      value={`${x.minutes} min · ${Math.round(x.share * 100)} %`}
                      hint={`${x.count} ${x.count === 1 ? 'tarea' : 'tareas'}`}
                    />
                  );
                })}
                {s.joint.count > 0 && (
                  <Line
                    color={colors.both}
                    label="En común"
                    value={`${s.joint.minutes} min`}
                    hint={`${s.joint.count} ${s.joint.count === 1 ? 'tarea' : 'tareas'}, cuentan enteras para cada persona`}
                  />
                )}
              </Card>
            </>
          )}

          {extra.size > 0 && (
            <Card style={{ gap: spacing.xs }}>
              <FieldLabel>Lo que no se ve</FieldLabel>
              {people
                .filter((p) => extra.has(p.id))
                .map((p) => {
                  const x = extra.get(p.id)!;
                  return (
                    <Text key={p.id} style={styles.body}>
                      {shared ? `${p.name}: ` : ''}
                      {x.minutes} min · {titlesLine(x.titles)}
                    </Text>
                  );
                })}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ver lo que no se ve"
                onPress={() => router.push('/no-se-ve')}
                hitSlop={8}
              >
                <Text style={styles.link}>Ver todo</Text>
              </Pressable>
            </Card>
          )}

          {thanksLine && (
            <Card style={{ gap: 2 }}>
              <FieldLabel>Gracias</FieldLabel>
              <Text style={styles.body}>💚 {thanksLine}</Text>
            </Card>
          )}

          {s.topRoom && (
            <Card style={{ gap: 2 }}>
              <FieldLabel>Donde más tiempo</FieldLabel>
              <Text style={styles.body}>
                {s.topRoom.name}: {s.topRoom.minutes} min
              </Text>
            </Card>
          )}
        </>
      )}

      {isCurrent && (
        <>
          <SectionTitle>La semana que viene</SectionTitle>
          <Card style={{ gap: spacing.sm }}>
            <Text style={styles.body}>
              {s.next.count === 0
                ? 'No hay nada previsto.'
                : `${s.next.count} ${s.next.count === 1 ? 'tarea' : 'tareas'}, unos ${s.next.minutes} min.`}
            </Text>
            {shared && s.next.count > 0 && (
              <>
                {people.map((p) => (
                  <Line
                    key={p.id}
                    color={p.color}
                    label={p.name}
                    value={`${s.next.perMember.get(p.id) ?? 0} min`}
                  />
                ))}
                {s.next.joint > 0 && (
                  <Line color={colors.both} label="En común" value={`${s.next.joint} min`} />
                )}
                {s.next.rotation > 0 && (
                  <Line
                    label="Por turnos"
                    value={`${s.next.rotation} min`}
                    hint="Se asignan al llegar el día, a quien menos carga lleve."
                  />
                )}
              </>
            )}
            {overdue > 0 && (
              <Text style={styles.help}>
                Además quedan {overdue} {overdue === 1 ? 'tarea vencida' : 'tareas vencidas'} de
                antes.
              </Text>
            )}
          </Card>
        </>
      )}

      <Button
        label="Ver el resumen del mes"
        variant="secondary"
        onPress={() => router.push({ pathname: '/resumen-mes', params: { mes: monthOf(week) } })}
      />
    </ScrollView>
  );
}

function Line({
  color,
  label,
  value,
  hint,
}: {
  color?: string;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <View style={styles.line}>
      {color ? <View style={[styles.swatch, { backgroundColor: color }]} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>{label}</Text>
        {hint ? <Text style={styles.help}>{hint}</Text> : null}
      </View>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  change: { fontSize: 12, fontWeight: '700' },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 60 },
  nav: { flexDirection: 'row', alignItems: 'center' },
  arrow: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 30, color: colors.ink },
  week: { fontSize: heading(20), fontFamily: fonts.heading, color: colors.ink },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  tile: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 2,
  },
  tileValue: { fontSize: heading(26), fontFamily: fonts.heading, color: colors.ink },
  tileUnit: { fontSize: 14, fontWeight: '600', color: colors.textSecondary },
  body: { fontSize: 15, color: colors.ink },
  link: { fontSize: 14, fontWeight: '700', color: colors.primary, marginTop: spacing.xs },
  help: { fontSize: 12, lineHeight: 17, color: colors.textSecondary },
  label: { fontSize: 14, fontWeight: '600', color: colors.ink },
  value: { fontSize: 14, fontWeight: '700', color: colors.ink },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  swatch: { width: 10, height: 10, borderRadius: 5 },
});
