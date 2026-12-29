import { createContext, useContext, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import {
  useDoneDays,
  useHistory,
  useMembers,
  useOrganizeEvents,
  useRequests,
  useSkips,
  useTaskViews,
} from '@/db/hooks';
import { currentLoads } from '@/db/sharing';
import { parseISODate } from '@/domain/dates';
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
import {
  changeLabel,
  effortShares,
  heatCells,
  insights,
  organizeShares,
  percentChange,
  periodRange,
  statsHistoryFrom,
  type HeatCell,
  type ShareMeasure,
  type StatsPeriod,
} from '@/domain/statsPanel';
import { weekdayIndex } from '@/domain/time';
import { longestRun } from '@/domain/yearReview';
import { useToday } from '@/lib/useToday';
import { CountUpText, Grow, useFirstVisit } from '@/ui/reveal';
import { Button, Card, Disclosure, FieldLabel, SectionTitle } from '@/ui/components';
import { InsightsCard } from '@/ui/InsightsCard';
import { Segmented, type SegmentOption } from '@/ui/Segmented';
import { SkipStats } from '@/ui/SkipStats';
import { StackedBar } from '@/ui/StackedBar';
import { colors, fonts, radius, spacing, heading, fitLines } from '@/ui/theme';

const PERIODS: SegmentOption<StatsPeriod>[] = [
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mes' },
  { value: 'year', label: 'Año' },
];

const MEASURES: SegmentOption<ShareMeasure>[] = [
  { value: 'minutes', label: 'Minutos' },
  { value: 'effort', label: 'Esfuerzo' },
  { value: 'organize', label: 'Organiza' },
];

/**
 * Estadísticas en una pantalla (0.68, aprobado en el lienzo): periodo Semana / Mes / Año
 * comparado con el anterior, frases de Hogarín, calendario de calor y reparto por minutos,
 * esfuerzo u organización. El detalle va plegado debajo.
 */
/** La primera vez que se abre (0.76): las barras crecen y las cifras cuentan hacia arriba. */
const RevealContext = createContext(false);

export default function Estadisticas() {
  const today = useToday();
  const reveal = useFirstVisit('estadisticas');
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
  const organizeEvents = useOrganizeEvents();
  const [period, setPeriod] = useState<StatsPeriod>('week');
  const [measure, setMeasure] = useState<ShareMeasure>('minutes');
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const toggle = (key: string) => setOpen((o) => ({ ...o, [key]: !o[key] }));
  const [week, setWeek] = useState<number>(7);

  const range = periodRange(period, today);
  const { from, prevFrom, prevTo } = range;
  // Solo el tramo que hace falta (D8); las rachas usan solo los días, de todo el historial.
  const maxFrequency = views.reduce((m, v) => Math.max(m, v.frequencyDays), 1);
  const all = useHistory(statsHistoryFrom(range, today, maxFrequency), today);
  const doneDays = useDoneDays();
  const current = useMemo(() => inRange(all, from, today), [all, from, today]);
  const previous = useMemo(() => inRange(all, prevFrom, prevTo), [all, prevFrom, prevTo]);
  const skipped = useSkips(from, today);
  const split = splitMinutes(current, memberIds);
  const joint = jointSummary(current);
  const total = current.reduce((s, r) => s + r.minutes, 0);
  const prevTotal = previous.reduce((s, r) => s + r.minutes, 0);
  const byRoom = averagesBy(current, (r) => r.roomName);
  const byTask = averagesBy(current, (r) => r.title).slice(0, 5);
  const plans = views.map((v) => ({
    taskId: v.id,
    startDate: v.startDate,
    frequencyDays: v.frequencyDays,
  }));
  // Lo que recorre el historial se calcula solo al cambiar los datos o el periodo.
  const { onTime, prevOnTime } = useMemo(
    () => ({
      onTime: onTimeRate(plans, all, from, today),
      prevOnTime: onTimeRate(plans, all, prevFrom, prevTo),
    }),
    // plans sale de views.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [views, all, from, today, prevFrom, prevTo],
  );
  const run = useMemo(() => streak(doneDays, today), [doneDays, today]);
  const best = useMemo(() => longestRun(doneDays), [doneDays]);
  const weeks = useMemo(
    () => weeklyEvolution(all, memberIds, today, 8),
    // memberIds sale de people.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [all, people, today],
  );
  const heat = useMemo(() => heatCells(all, from, today), [all, from, today]);
  const lines = insights(current, previous, shared);
  const effort = effortShares(current, memberIds);
  const organize = organizeShares(organizeEvents, from, today, memberIds);
  // La carga de 14 días es la de la rotación (incluye el escalado por días presentes).
  const unbalanced = shared ? imbalance(currentLoads(db, today)) : null;
  const onTimePoints =
    onTime === null || prevOnTime === null ? null : Math.round((onTime - prevOnTime) * 100);

  const shareSegments =
    measure === 'minutes'
      ? [
          ...people.map((p) => ({
            key: p.id,
            value: split.individual.get(p.id) ?? 0,
            color: p.color,
          })),
          { key: 'joint', value: split.joint, color: colors.both },
        ]
      : people.map((p) => ({
          key: p.id,
          value: (measure === 'effort' ? effort : organize.shares).get(p.id) ?? 0,
          color: p.color,
        }));

  return (
    <RevealContext.Provider value={reveal}>
      <ScrollView contentContainerStyle={styles.content}>
        <Segmented label="Periodo" options={PERIODS} value={period} onChange={setPeriod} />

        <View style={styles.tiles}>
          <Tile
            value={formatNumber(period === 'year' ? Math.round(total / 60) : total)}
            unit={period === 'year' ? 'h' : 'min'}
            label="dedicados"
            change={changeLabel(percentChange(total, prevTotal))}
            better={total >= prevTotal}
          />
          <Tile
            value={formatNumber(current.length)}
            label="tareas hechas"
            change={changeLabel(percentChange(current.length, previous.length))}
            better={current.length >= previous.length}
          />
          <Tile
            value={onTime === null ? '—' : `${Math.round(onTime * 100)} %`}
            label="a tiempo"
            change={
              onTimePoints === null
                ? null
                : onTimePoints === 0
                  ? '= que antes'
                  : `${onTimePoints > 0 ? '▲' : '▼'} ${Math.abs(onTimePoints)} puntos`
            }
            better={(onTimePoints ?? 0) >= 0}
          />
          <Tile
            value={`${run}`}
            unit={run === 1 ? 'día' : 'días'}
            label="de racha"
            change={
              best && best.days > run ? `récord: ${best.days} días` : run > 1 ? '¡récord!' : null
            }
            better
            onPress={() => router.push('/logros')}
            hint="Abre los logros del hogar"
          />
        </View>

        <InsightsCard lines={lines} />

        <HeatCalendar cells={heat} label={range.label} week={period === 'week'} />

        {period === 'year' && (
          <Button
            label={`Tu año en casa · ${today.slice(0, 4)}`}
            onPress={() =>
              router.push({ pathname: '/tu-ano', params: { year: today.slice(0, 4) } })
            }
          />
        )}

        {shared && (
          <Card style={{ gap: spacing.md }}>
            <SectionTitle>Reparto</SectionTitle>
            <Segmented
              label="Medida del reparto"
              options={MEASURES}
              value={measure}
              onChange={setMeasure}
            />
            <StackedBar segments={shareSegments} />
            {people.map((p) => (
              <LegendRow
                key={p.id}
                color={p.color}
                label={p.name}
                value={
                  measure === 'minutes'
                    ? `${split.perMember.get(p.id) ?? 0} min · ${pct(split.share.get(p.id))}`
                    : measure === 'effort'
                      ? pct(effort.get(p.id))
                      : `${organize.counts.get(p.id) ?? 0} · ${pct(organize.shares.get(p.id))}`
                }
                hint={
                  measure === 'minutes'
                    ? `${split.individual.get(p.id) ?? 0} min por su cuenta`
                    : undefined
                }
              />
            ))}
            {measure === 'minutes' && (
              <LegendRow color={colors.both} label="En común" value={`${split.joint} min`} />
            )}
            <Text style={styles.help}>{MEASURE_HELP[measure]}</Text>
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
        )}

        <Card style={{ gap: spacing.xs }}>
          <Disclosure
            title="Por habitación"
            summary={byRoom[0] ? `Más tiempo: ${byRoom[0].key}` : 'Nada en este periodo'}
            open={!!open.room}
            onToggle={() => toggle('room')}
          >
            {byRoom.map((r) => (
              <AverageLine key={r.key} row={r} shared={shared} />
            ))}
          </Disclosure>
          <Disclosure
            title="Lo que más tiempo lleva"
            summary={byTask[0] ? byTask[0].key : 'Nada en este periodo'}
            open={!!open.task}
            onToggle={() => toggle('task')}
          >
            {byTask.map((r) => (
              <AverageLine key={r.key} row={r} shared={shared} />
            ))}
          </Disclosure>
          <Disclosure
            title="Evolución · 8 semanas"
            summary="Minutos de cada semana"
            open={!!open.weeks}
            onToggle={() => toggle('weeks')}
          >
            <WeekBars weeks={weeks} people={people} selected={week} onSelect={setWeek} />
            <WeekDetail bucket={weeks[week]} people={people} shared={shared} />
          </Disclosure>
          {shared && (
            <Disclosure
              title="En común"
              summary={
                joint.count === 0
                  ? 'Nada en común en este periodo'
                  : `${joint.minutes} min en común`
              }
              open={!!open.joint}
              onToggle={() => toggle('joint')}
            >
              {joint.count === 0 ? (
                <Text style={styles.help}>
                  Aún no hay tareas hechas en común en este periodo. Usa «La hicimos en común» o el
                  modo «En común» de una tarea.
                </Text>
              ) : (
                <>
                  <LegendRow
                    color={colors.both}
                    label="Minutos en común"
                    value={`${joint.minutes} min`}
                  />
                  <LegendRow label="Tareas conjuntas" value={`${joint.count}`} />
                  <LegendRow label="Tiempo medio" value={`${joint.avgMinutes} min`} />
                  <FieldLabel>Las que más hacéis en común</FieldLabel>
                  {joint.top.map((t) => (
                    <LegendRow key={t.title} label={t.title} value={`${t.count} ×`} />
                  ))}
                </>
              )}
            </Disclosure>
          )}
          {shared && (
            <Disclosure
              title="Peticiones"
              summary={anyRequest ? 'Pedidas y aceptadas, desde el principio' : 'Ninguna aún'}
              open={!!open.requests}
              onToggle={() => toggle('requests')}
            >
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
                    No cuentan las retiradas ni las que se hicieron antes de responder.
                  </Text>
                </>
              )}
            </Disclosure>
          )}
          <Disclosure
            title="Tareas eliminadas de Hoy"
            summary={
              skipped.length === 0 ? 'Ninguna en este periodo' : `${skipped.length} en este periodo`
            }
            open={!!open.skipped}
            onToggle={() => toggle('skipped')}
          >
            <SkipStats
              records={skipped}
              onEdit={(id) => router.push({ pathname: '/tarea/editar', params: { id } })}
              onReparto={shared ? () => router.push('/reparto') : undefined}
            />
          </Disclosure>
        </Card>

        <Text style={styles.help}>
          Las cifras se comparan con el mismo tramo del periodo anterior. «A tiempo»: hecha antes o
          el mismo día que tocaba. Racha: días seguidos con algo hecho.
        </Text>
      </ScrollView>
    </RevealContext.Provider>
  );
}

const MEASURE_HELP: Record<ShareMeasure, string> = {
  minutes:
    'Los minutos de cada persona incluyen las conjuntas enteras; la barra muestra cada minuto una sola vez.',
  effort: 'Minutos × intensidad de la tarea (1 ligera, 2 normal, 3 pesada): pesa más lo más duro.',
  organize:
    'Tareas creadas y peticiones enviadas en el periodo: el trabajo de pensar y organizar. Las tareas cuentan desde la 0.68.',
};

const pct = (share: number | undefined) => `${Math.round((share ?? 0) * 100)} %`;
const formatNumber = (n: number) => n.toLocaleString('es-ES');

const HEAT_DAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

/** Calendario de calor: columnas por semana (lunes arriba); la semana, en una fila con su día. */
function HeatCalendar({ cells, label, week }: { cells: HeatCell[]; label: string; week: boolean }) {
  const active = cells.filter((c) => c.minutes > 0).length;
  const a11y = `${label}: ${active} de ${cells.length} días con algo hecho`;
  const shade = (level: number) =>
    level === 0
      ? { backgroundColor: colors.track }
      : { backgroundColor: colors.primary, opacity: 0.2 + level * 0.16 };
  if (week) {
    return (
      <View accessible accessibilityLabel={a11y} style={{ gap: spacing.xs }}>
        <Text style={styles.heatTitle}>{label.toUpperCase()}</Text>
        <View style={styles.heatWeek}>
          {cells.map((c) => (
            <View key={c.day} style={{ flex: 1, gap: 4, alignItems: 'center' }}>
              <View style={[styles.heatBig, shade(c.level)]} />
              <Text style={styles.axis}>{HEAT_DAYS[weekdayIndex(c.day)]}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  }
  const padded: (HeatCell | null)[] = [...Array(weekdayIndex(cells[0].day)).fill(null), ...cells];
  const columns: (HeatCell | null)[][] = [];
  for (let i = 0; i < padded.length; i += 7) columns.push(padded.slice(i, i + 7));
  const gap = columns.length > 20 ? 1 : 3;
  return (
    <View accessible accessibilityLabel={a11y} style={{ gap: spacing.xs }}>
      <Text style={styles.heatTitle}>{label.toUpperCase()} · CADA CUADRO, UN DÍA</Text>
      <View style={[styles.heatGrid, { gap }]}>
        {columns.map((col, i) => (
          <View key={i} style={{ flex: 1, gap, maxWidth: 28 }}>
            {col.map((c, j) => (
              <View
                key={c?.day ?? `v${j}`}
                style={[styles.heatCell, c ? shade(c.level) : { backgroundColor: 'transparent' }]}
              />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

function Tile({
  value,
  unit,
  label,
  change,
  better,
  onPress,
  hint,
}: {
  value: string;
  unit?: string;
  label: string;
  change?: string | null;
  better?: boolean;
  onPress?: () => void;
  hint?: string;
}) {
  const reveal = useContext(RevealContext);
  const body = (
    <>
      <Text style={styles.tileValue} numberOfLines={fitLines(1)} adjustsFontSizeToFit>
        <CountUpText value={value} on={reveal} />
        {unit && <Text style={styles.tileUnit}> {unit}</Text>}
      </Text>
      <Text style={styles.help}>{label}</Text>
      {change && (
        <Text style={[styles.change, { color: better ? colors.primary : colors.warningText }]}>
          {change}
        </Text>
      )}
    </>
  );
  const a11y = [value, unit, label, change].filter(Boolean).join(' ');
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, pressed && { opacity: 0.8 }]}
    >
      {body}
    </Pressable>
  ) : (
    <View style={styles.tile} accessible accessibilityLabel={a11y}>
      {body}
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
    row.jointAvg !== null ? `${row.jointAvg} min en común` : null,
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
  const reveal = useContext(RevealContext);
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
              <Grow
                on={reveal}
                index={i}
                style={{ height: (totals[i] / max) * CHART_HEIGHT, gap: 2 }}
              >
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
              </Grow>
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
      {shared && <LegendRow color={colors.both} label="En común" value={`${bucket.joint} min`} />}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 60 },
  change: { fontSize: 12, fontWeight: '700' },
  heatTitle: { fontSize: 12, fontWeight: '700', letterSpacing: 0.6, color: colors.textSecondary },
  heatWeek: { flexDirection: 'row', gap: 6 },
  heatBig: { width: '100%', aspectRatio: 1, borderRadius: 6 },
  heatGrid: { flexDirection: 'row' },
  heatCell: { aspectRatio: 1, borderRadius: 2 },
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
