import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';

import { inRange } from '@/domain/stats';
import { changeLabel, insights, percentChange } from '@/domain/statsPanel';
import { useHistory, useHousehold, useMembers, usePurchases } from '@/db/hooks';
import { formatEuros, monthLabel, monthOf, shiftMonth } from '@/domain/expenses';
import {
  formatDuration,
  monthlyMoney,
  monthlyShareText,
  monthlySummary,
  monthRange,
} from '@/domain/monthly';
import { useToday } from '@/lib/useToday';
import { Toggle } from '@/ui/Toggle';
import { Button, Card, EmptyState, FieldLabel, SectionTitle } from '@/ui/components';
import { InsightsCard } from '@/ui/InsightsCard';
import { StackedBar } from '@/ui/StackedBar';
import { colors, fonts, radius, spacing, heading } from '@/ui/theme';

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Resumen de un mes (HU6.10): lo hecho, el reparto, lo que más se hizo y los gastos. */
export default function ResumenMes() {
  const today = useToday();
  const current = monthOf(today);
  const params = useLocalSearchParams<{ mes?: string }>();
  const month =
    params.mes && /^\d{4}-\d{2}$/.test(params.mes) && params.mes <= current ? params.mes : current;
  const isCurrent = month === current;
  const [withMoney, setWithMoney] = useState(true);

  const people = useMembers();
  const { household } = useHousehold();
  const shared = people.length > 1;
  const ids = people.map((p) => p.id);
  const { to } = monthRange(month);
  const history = useHistory(monthRange(shiftMonth(month, -1)).from, to);
  const { purchases, expenses, shares } = usePurchases(month, today);

  const s = monthlySummary(history, ids, month);
  const money = monthlyMoney([...purchases, ...expenses], ids, shares);
  const hasMoney = money.total > 0 || money.transfers.length > 0;
  const diff = s.done.minutes - s.previous.minutes;
  // Cifras comparadas y frases de Hogarín (0.68), como en Estadísticas.
  const prevRange = monthRange(shiftMonth(month, -1));
  const lines = insights(
    inRange(history, monthRange(month).from, to),
    inRange(history, prevRange.from, prevRange.to),
    shared,
  );
  const minutesChange = changeLabel(percentChange(s.done.minutes, s.previous.minutes));
  const names = new Map(people.map((p) => [p.id, p.name]));
  const prevName = monthLabel(shiftMonth(month, -1)).replace(/ de \d+$/, '');

  const go = (m: string) => router.setParams({ mes: m });
  const share = () =>
    void Share.share({
      message: monthlyShareText(s, names, withMoney && hasMoney ? money : null, {
        household: household?.name,
        partial: isCurrent,
      }),
    });

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.nav}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mes anterior"
          onPress={() => go(shiftMonth(month, -1))}
          style={styles.arrow}
          hitSlop={8}
        >
          <Text style={styles.arrowText}>‹</Text>
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text accessibilityRole="header" style={styles.title}>
            {capital(monthLabel(month))}
          </Text>
          <Text style={styles.help}>{isCurrent ? 'Este mes, hasta hoy' : 'Mes completo'}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mes siguiente"
          accessibilityState={{ disabled: isCurrent }}
          disabled={isCurrent}
          onPress={() => go(shiftMonth(month, 1))}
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
              ? 'Este mes aún no se ha marcado ninguna tarea como hecha.'
              : 'Ese mes no se marcó ninguna tarea como hecha.'
          }
        />
      ) : (
        <>
          <View style={styles.tiles}>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>{s.done.count}</Text>
              <Text style={styles.help}>
                tareas hechas en {s.activeDays} {s.activeDays === 1 ? 'día' : 'días'}
              </Text>
            </View>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>{formatDuration(s.done.minutes)}</Text>
              <Text style={styles.help}>
                {s.previous.minutes === 0
                  ? `en ${prevName}, nada`
                  : diff === 0
                    ? `igual que en ${prevName}`
                    : `${diff > 0 ? '+' : '−'}${formatDuration(Math.abs(diff))} que en ${prevName}`}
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
                      value={`${formatDuration(x.minutes)} · ${Math.round(x.share * 100)} %`}
                      hint={`${x.count} ${x.count === 1 ? 'tarea' : 'tareas'}`}
                    />
                  );
                })}
                {s.joint.count > 0 && (
                  <Line
                    color={colors.both}
                    label="En común"
                    value={formatDuration(s.joint.minutes)}
                    hint={`${s.joint.count} ${s.joint.count === 1 ? 'tarea' : 'tareas'}, cuentan enteras para cada persona`}
                  />
                )}
              </Card>
            </>
          )}

          {s.topRooms.length > 0 && (
            <Card style={{ gap: spacing.sm }}>
              <FieldLabel>Donde más tiempo</FieldLabel>
              {s.topRooms.map((r) => (
                <Line key={r.name} label={r.name} value={formatDuration(r.minutes)} />
              ))}
            </Card>
          )}
          {s.topTasks.length > 0 && (
            <Card style={{ gap: spacing.sm }}>
              <FieldLabel>Lo más repetido</FieldLabel>
              {s.topTasks.map((t) => (
                <Line key={t.title} label={t.title} value={`${t.count} veces`} />
              ))}
            </Card>
          )}
        </>
      )}

      {hasMoney && (
        <>
          <SectionTitle>Gastos</SectionTitle>
          <Card style={{ gap: spacing.sm }}>
            <Line
              label="Total"
              value={formatEuros(money.total)}
              hint={`${money.count} ${money.count === 1 ? 'gasto' : 'gastos'}${money.missing > 0 ? ` · faltan ${money.missing} ${money.missing === 1 ? 'coste' : 'costes'}` : ''}`}
            />
            {shared &&
              (money.transfers.length === 0 ? (
                <Text style={styles.help}>Estáis en paz.</Text>
              ) : (
                money.transfers.map((t) => (
                  <Text key={`${t.from}-${t.to}`} style={styles.body}>
                    {names.get(t.from) ?? 'Alguien'} paga {formatEuros(t.cents)} a{' '}
                    {names.get(t.to) ?? 'alguien'}
                  </Text>
                ))
              ))}
            <Button
              label="Ver los gastos"
              variant="secondary"
              onPress={() => router.push('/gastos')}
            />
          </Card>
        </>
      )}

      <SectionTitle>Compartir</SectionTitle>
      <Card style={{ gap: spacing.md }}>
        <Text style={styles.help}>
          Manda el resumen como texto por WhatsApp, correo o la app que quieras.
        </Text>
        {hasMoney && (
          <View style={styles.line}>
            <Text style={[styles.label, { flex: 1 }]}>Incluir los gastos</Text>
            <Toggle
              accessibilityLabel="Incluir los gastos"
              value={withMoney}
              onValueChange={setWithMoney}
            />
          </View>
        )}
        <Button label="Compartir el resumen" onPress={share} />
      </Card>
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
  title: { fontSize: heading(20), fontFamily: fonts.heading, color: colors.ink },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  tile: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 2,
  },
  tileValue: { fontSize: heading(24), fontFamily: fonts.heading, color: colors.ink },
  body: { fontSize: 15, color: colors.ink },
  help: { fontSize: 12, lineHeight: 17, color: colors.textSecondary },
  label: { fontSize: 14, fontWeight: '600', color: colors.ink },
  value: { fontSize: 14, fontWeight: '700', color: colors.ink },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  swatch: { width: 10, height: 10, borderRadius: 5 },
});
