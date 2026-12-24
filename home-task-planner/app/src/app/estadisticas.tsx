import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useHistory, useMembers, useRequests, useSkips, useTaskViews } from '@/db/hooks';
import { currentLoads } from '@/db/sharing';
import { addDays, parseISODate } from '@/domain/dates';
import {
  averagesBy,
  imbalance,
  inRange,
  jointSummary,
  onTimeRate,
  splitMinutes,
  streak,
  weeklyEvolution,
  type WeekBucket,
} from '@/domain/stats';
import { requestStats } from '@/domain/requests';
import { useToday } from '@/lib/useToday';
import { Button, Card, Chip, FieldLabel, SectionTitle } from '@/ui/components';
import { SkipStats } from '@/ui/SkipStats';
import { StackedBar } from '@/ui/StackedBar';
import { colors, fonts, radius, spacing, heading, fitLines } from '@/ui/theme';

const PERIODS = [
  { days: 7, label: '7 días' },
  { days: 30, label: '30 días' },
] as const;

export default function Estadisticas() {
  const today = useToday();
  const people = useMembers();
  const shared = people.length > 1;
  const requests = useRequests();
  const asked = requestStats(
    requests,
    people.map((p) => p.id),
  );
  const anyRequest = [...asked.values()].some(
    (r) => r.sent + r.accepted + r.declined + r.expired > 0,
  );
  const memberIds = people.map((p) => p.id);
  const { views } = useTaskViews(today);
  // Todo el historial: la puntualidad necesita la vez anterior de cada tarea.
  const all = useHistory('0000-01-01', today);
  const [days, setDays] = useState<number>(7);
  const [week, setWeek] = useState<number>(7);

  const from = addDays(today, -(days - 1));
  const period = useMemo(() => inRange(all, from, today), [all, from, today]);
  const skipped = useSkips(from, today);
  const split = splitMinutes(period, memberIds);
  const joint = jointSummary(period);
  const total = period.reduce((s, r) => s + r.minutes, 0);
  const byRoom = averagesBy(period, (r) => r.roomName);
  const byTask = averagesBy(period, (r) => r.title).slice(0, 5);
  const onTime = onTimeRate(
    views.map((v) => ({ taskId: v.id, startDate: v.startDate, frequencyDays: v.frequencyDays })),
    all,
    from,
    today,
  );
  const run = streak(new Set(all.map((r) => r.doneOn)), today);
  const weeks = weeklyEvolution(all, memberIds, today, 8);
  // La carga de 14 días es la de la rotación (incluye el escalado por días presentes).
  const unbalanced = shared ? imbalance(currentLoads(db, today)) : null;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.chips}>
        {PERIODS.map((p) => (
          <Chip
            key={p.days}
            label={`Últimos ${p.label}`}
            selected={days === p.days}
            onPress={() => setDays(p.days)}
          />
        ))}
      </View>

      <Button label="Logros del hogar" variant="secondary" onPress={() => router.push('/logros')} />

      <View style={styles.tiles}>
        <Tile value={`${total}`} unit="min" label="dedicados" />
        <Tile value={`${period.length}`} label="tareas hechas" />
        <Tile value={onTime === null ? '—' : `${Math.round(onTime * 100)} %`} label="a tiempo" />
        <Tile value={`${run}`} unit={run === 1 ? 'día' : 'días'} label="de racha" />
      </View>

      {shared && (
        <>
          <SectionTitle>Reparto</SectionTitle>
          <Card style={{ gap: spacing.md }}>
            <StackedBar
              segments={[
                ...people.map((p) => ({
                  key: p.id,
                  value: split.individual.get(p.id) ?? 0,
                  color: p.color,
                })),
                { key: 'joint', value: split.joint, color: colors.both },
              ]}
            />
            {people.map((p) => (
              <LegendRow
                key={p.id}
                color={p.color}
                label={p.name}
                value={`${split.perMember.get(p.id) ?? 0} min · ${Math.round(
                  (split.share.get(p.id) ?? 0) * 100,
                )} %`}
                hint={`${split.individual.get(p.id) ?? 0} min por su cuenta`}
              />
            ))}
            <LegendRow color={colors.both} label="Ambos" value={`${split.joint} min`} />
            <Text style={styles.help}>
              Los minutos de cada persona incluyen las conjuntas enteras; la barra muestra cada
              minuto una sola vez.
            </Text>
            {unbalanced !== null && (
              <View style={styles.warning} accessibilityRole="alert">
                <Text
                  style={styles.warningTitle}
                  accessibilityRole="header"
                  accessibilityLabel="Aviso: reparto desequilibrado"
                >
                  ⚠ Reparto desequilibrado
                </Text>
                <Text style={styles.help}>
                  En los últimos 14 días la carga difiere un {Math.round(unbalanced * 100)} %. La
                  rotación irá dando más tareas a quien lleva menos.
                </Text>
              </View>
            )}
          </Card>

          <SectionTitle>Ambos</SectionTitle>
          <Card style={{ gap: spacing.sm }}>
            {joint.count === 0 ? (
              <Text style={styles.help}>
                Aún no hay tareas hechas juntos en este periodo. Usa «La hicimos juntos» o el modo
                «Juntos» de una tarea.
              </Text>
            ) : (
              <>
                <LegendRow
                  color={colors.both}
                  label="Minutos juntos"
                  value={`${joint.minutes} min`}
                />
                <LegendRow label="Tareas conjuntas" value={`${joint.count}`} />
                <LegendRow label="Tiempo medio" value={`${joint.avgMinutes} min`} />
                <FieldLabel>Las que más hacéis juntos</FieldLabel>
                {joint.top.map((t) => (
                  <LegendRow key={t.title} label={t.title} value={`${t.count} ×`} />
                ))}
              </>
            )}
          </Card>

          <SectionTitle>Peticiones</SectionTitle>
          <Card style={{ gap: spacing.sm }}>
            {!anyRequest ? (
              <Text style={styles.help}>
                Aún no se ha pedido ninguna tarea. Desde una tarea tuya puedes pedírsela a otra
                persona; si no puede, queda pendiente del hogar.
              </Text>
            ) : (
              <>
                {people.map((p) => {
                  const r = asked.get(p.id)!;
                  const answered = r.accepted + r.declined + r.expired;
                  return (
                    <LegendRow
                      key={p.id}
                      color={p.color}
                      label={p.name}
                      value={`${r.accepted} de ${answered}`}
                      hint={`Ha pedido ${r.sent}. De lo que le pidieron: aceptó ${r.accepted}, no pudo ${r.declined}, sin responder ${r.expired}.`}
                    />
                  );
                })}
                <Text style={styles.help}>
                  Desde el principio. No cuentan las retiradas ni las que se hicieron antes de
                  responder.
                </Text>
              </>
            )}
          </Card>
        </>
      )}

      <SectionTitle>Evolución · 8 semanas</SectionTitle>
      <Card style={{ gap: spacing.md }}>
        <WeekBars weeks={weeks} people={people} selected={week} onSelect={setWeek} />
        <WeekDetail bucket={weeks[week]} people={people} shared={shared} />
      </Card>

      <SectionTitle>Por habitación</SectionTitle>
      <Card style={{ gap: spacing.sm }}>
        {byRoom.length === 0 && <Text style={styles.help}>Nada hecho en este periodo.</Text>}
        {byRoom.map((r) => (
          <AverageLine key={r.key} row={r} shared={shared} />
        ))}
      </Card>

      <SectionTitle>Lo que más tiempo lleva</SectionTitle>
      <Card style={{ gap: spacing.sm }}>
        {byTask.length === 0 && <Text style={styles.help}>Nada hecho en este periodo.</Text>}
        {byTask.map((r) => (
          <AverageLine key={r.key} row={r} shared={shared} />
        ))}
      </Card>

      <SectionTitle>Tareas eliminadas de Hoy</SectionTitle>
      <SkipStats
        records={skipped}
        onEdit={(id) => router.push({ pathname: '/tarea/editar', params: { id } })}
        onReparto={shared ? () => router.push('/reparto') : undefined}
      />

      <Text style={styles.help}>
        «A tiempo»: hecha antes o el mismo día que tocaba. Racha: días seguidos con algo hecho.
      </Text>
    </ScrollView>
  );
}

function Tile({ value, unit, label }: { value: string; unit?: string; label: string }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileValue}>
        {value}
        {unit && <Text style={styles.tileUnit}> {unit}</Text>}
      </Text>
      <Text style={styles.help}>{label}</Text>
    </View>
  );
}

function LegendRow({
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
    <View style={styles.legendRow}>
      {color && <View style={[styles.swatch, { backgroundColor: color }]} />}
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>{label}</Text>
        {hint && <Text style={styles.help}>{hint}</Text>}
      </View>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

function AverageLine({
  row,
  shared,
}: {
  row: ReturnType<typeof averagesBy>[number];
  shared: boolean;
}) {
  const parts = [
    row.individualAvg !== null ? `${row.individualAvg} min${shared ? ' solo' : ''}` : null,
    row.jointAvg !== null ? `${row.jointAvg} min juntos` : null,
  ].filter(Boolean);
  return (
    <LegendRow
      label={row.key}
      hint={`Media: ${parts.join(' · ')} · ${row.count} ${row.count === 1 ? 'vez' : 'veces'}`}
      value={`${row.totalMinutes} min`}
    />
  );
}

const CHART_HEIGHT = 120;

/** Barras apiladas por semana; tocar una muestra sus números debajo. */
function WeekBars({
  weeks,
  people,
  selected,
  onSelect,
}: {
  weeks: WeekBucket[];
  people: { id: string; color: string; name: string }[];
  selected: number;
  onSelect: (i: number) => void;
}) {
  const totals = weeks.map((w) => [...w.individual.values()].reduce((a, b) => a + b, 0) + w.joint);
  const max = Math.max(1, ...totals);
  return (
    <View style={styles.bars}>
      {weeks.map((w, i) => {
        const segments = [
          ...people.map((p) => ({ key: p.id, value: w.individual.get(p.id) ?? 0, color: p.color })),
          { key: 'joint', value: w.joint, color: colors.both },
        ].filter((s) => s.value > 0);
        const d = parseISODate(w.weekStart);
        return (
          <Pressable
            key={w.weekStart}
            accessibilityRole="button"
            accessibilityState={{ selected: i === selected }}
            accessibilityLabel={`Semana del ${d.getDate()}/${d.getMonth() + 1}: ${totals[i]} minutos`}
            onPress={() => onSelect(i)}
            style={styles.barCol}
            hitSlop={4}
          >
            <View style={[styles.barArea, i === selected && styles.barSelected]}>
              <View style={{ height: (totals[i] / max) * CHART_HEIGHT, gap: 2 }}>
                {[...segments].reverse().map((s, j) => (
                  <View
                    key={s.key}
                    style={{
                      flex: s.value,
                      backgroundColor: s.color,
                      borderTopLeftRadius: j === 0 ? 4 : 0,
                      borderTopRightRadius: j === 0 ? 4 : 0,
                    }}
                  />
                ))}
              </View>
            </View>
            <Text
              numberOfLines={fitLines(1)}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={[styles.axis, i === selected && { color: colors.ink, fontWeight: '700' }]}
            >
              {d.getDate()}/{d.getMonth() + 1}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function WeekDetail({
  bucket,
  people,
  shared,
}: {
  bucket: WeekBucket;
  people: { id: string; color: string; name: string }[];
  shared: boolean;
}) {
  const d = parseISODate(bucket.weekStart);
  const total = [...bucket.individual.values()].reduce((a, b) => a + b, 0) + bucket.joint;
  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={styles.label}>
        Semana del {d.getDate()}/{d.getMonth() + 1}: {total} min
      </Text>
      {shared &&
        people.map((p) => (
          <LegendRow
            key={p.id}
            color={p.color}
            label={p.name}
            value={`${bucket.individual.get(p.id) ?? 0} min`}
          />
        ))}
      {shared && <LegendRow color={colors.both} label="Ambos" value={`${bucket.joint} min`} />}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, gap: spacing.lg, paddingBottom: 60 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 2,
  },
  tileValue: { fontSize: heading(26), fontFamily: fonts.heading, color: colors.ink },
  tileUnit: { fontSize: 14, fontWeight: '600', color: colors.textSecondary },
  help: { fontSize: 12, lineHeight: 17, color: colors.textSecondary },
  label: { fontSize: 14, fontWeight: '600', color: colors.ink },
  value: { fontSize: 14, fontWeight: '700', color: colors.ink },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  swatch: { width: 10, height: 10, borderRadius: 5 },
  warning: {
    backgroundColor: colors.warningSoft,
    borderRadius: radius.sm,
    padding: spacing.md,
    gap: 2,
  },
  warningTitle: { fontSize: 14, fontWeight: '700', color: colors.warningText },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  barCol: { flex: 1, alignItems: 'stretch', gap: 4 },
  barArea: {
    height: CHART_HEIGHT + 4,
    justifyContent: 'flex-end',
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    borderRadius: 4,
  },
  barSelected: { backgroundColor: colors.track },
  axis: { fontSize: 12, textAlign: 'center', color: colors.textSecondary },
});
