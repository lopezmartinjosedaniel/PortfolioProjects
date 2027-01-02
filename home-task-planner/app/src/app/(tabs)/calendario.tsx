import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { printWeek } from '@/lib/printWeek';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { tabUsesTwoPanes, useLayoutClass } from '@/ui/layout';
import { TwoPane } from '@/ui/TwoPane';

import { db } from '@/db/client';
import {
  useAbsences,
  useHistory,
  useHousehold,
  useLocalSetting,
  useMascotOn,
  useMembers,
  useRoutineViews,
  useTaskViews,
} from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import { parseCollapsed, toggleCollapsed } from '@/db/todaySort';
import { DENSITY_KEY, parseDensity } from '@/domain/density';
import { awayMinutesOn, covers, onVacation } from '@/domain/absences';
import {
  addMonths,
  daysInMonth,
  formatMonth,
  formatWeek,
  monthOf,
  weekDays,
  type ISOMonth,
} from '@/domain/calendar';
import { addDays, formatLongDate, formatShortDay, type ISODate } from '@/domain/dates';
import { monthDayOpen, openMonthDay, toggleMonthDay } from '@/domain/monthList';
import { forecastMinutes, forecastTasks, routinesOn } from '@/domain/forecast';
import { splitMinutes } from '@/domain/stats';
import { useToday } from '@/lib/useToday';
import { usePullRefresh } from '@/ui/PullRefresh';
import { DayDetail, DaySummary } from '@/ui/calendar/DayDetail';
import {
  byDay,
  dayDots,
  filterForecast,
  filterHistory,
  sumMinutes,
  toForecastTask,
  type Filter,
} from '@/ui/calendar/model';
import { MonthGrid } from '@/ui/calendar/MonthGrid';
import { WeekStrip } from '@/ui/calendar/WeekStrip';
import { Button, IconButton } from '@/ui/components';
import { ViewButton } from '@/ui/ListControls';
import { OptionSheet } from '@/ui/OptionSheet';
import { Segmented } from '@/ui/Segmented';
import { useTourAnchor } from '@/ui/tourTargets';
import { colors, fonts, spacing, heading } from '@/ui/theme';
import { TipCard } from '@/ui/TipCard';
import { useTip } from '@/ui/useTip';

type Mode = 'week' | 'month';

/** Apartados plegados de la vista Semana («Hecho», «Previsto»), por dispositivo (0.51). */
const WEEK_COLLAPSED_KEY = 'calendario.collapsed';

export default function CalendarioScreen() {
  const pull = usePullRefresh();
  const density = parseDensity(useLocalSetting(DENSITY_KEY));
  const weekAnchor = useTourAnchor('calendario.week');
  const today = useToday();
  const people = useMembers();
  const shared = people.length > 1;
  const mascot = useMascotOn();
  const tip = useTip('calendario');
  const [mode, setMode] = useState<Mode>('week');
  const [selected, setSelected] = useState<ISODate>(today);
  const panes = tabUsesTwoPanes(useLayoutClass(), 'calendario');
  const [month, setMonth] = useState<ISOMonth>(monthOf(today));
  const [monthDay, setMonthDay] = useState<ISODate | null>(null);
  const [filter, setFilter] = useState<Filter>({ kind: 'all' });
  // Persona en una hoja (0.61): una sola fila de controles, como en Hoy.
  const [picking, setPicking] = useState(false);
  const filterLabel =
    filter.kind === 'all'
      ? 'Todo el hogar'
      : filter.kind === 'joint'
        ? 'En común'
        : (people.find((p) => p.id === filter.id)?.name ?? 'Todo el hogar');
  const collapsedSetting = useLocalSetting(WEEK_COLLAPSED_KEY);
  const collapsed = parseCollapsed(collapsedSetting);
  const toggleSection = (key: string) =>
    setLocal(db, WEEK_COLLAPSED_KEY, toggleCollapsed(collapsedSetting, key));

  const week = weekDays(selected);
  const monthDays = daysInMonth(month);
  const from: ISODate = mode === 'week' ? week[0] : monthDays[0];
  const to: ISODate = mode === 'week' ? week[6] : monthDays[monthDays.length - 1];

  const { views } = useTaskViews(today);
  const { household } = useHousehold();
  const routines = useRoutineViews(today, views);
  const history = useHistory(from, to);
  const absences = useAbsences();

  // El React Compiler memoiza estos cálculos entre renders.
  const occ = forecastTasks(views.map(toForecastTask), from, to, today, {
    absences,
    memberIds: people.map((p) => p.id),
  });
  const doneByDay = byDay(filterHistory(history, filter));
  const plannedByDay = byDay(filterForecast(occ, filter));
  const viewMap = new Map(views.map((v) => [v.id, v]));

  const memberIds = people.map((p) => p.id);
  const doneOn = (d: ISODate) => doneByDay.get(d) ?? [];
  const plannedOn = (d: ISODate) => plannedByDay.get(d) ?? [];
  const awayOn = (d: ISODate): string | null => {
    if (onVacation(absences, d)) return 'Vacaciones';
    const names = people
      .filter((p) => absences.some((a) => a.memberId === p.id && covers(a, d)))
      .map((p) => p.name);
    // Por horas (0.96): se dice aparte.
    const some = people
      .filter((p) => !names.includes(p.name) && awayMinutesOn(absences, p.id, d, 0, 24 * 60) > 0)
      .map((p) => p.name);
    const parts = [
      names.length ? `Fuera: ${names.join(', ')}` : '',
      some.length ? `Unas horas fuera: ${some.join(', ')}` : '',
    ].filter(Boolean);
    return parts.length ? parts.join(' · ') : null;
  };
  // Con filtro de persona, solo sus rutinas; con «Ambos», ninguna.
  const routinesFor = (d: ISODate) =>
    routinesOn(routines, d).filter(
      (r) => filter.kind === 'all' || (filter.kind === 'member' && r.ownerMemberId === filter.id),
    );

  const shift = (n: number) => {
    if (mode === 'week') setSelected(addDays(selected, 7 * n));
    else {
      setMonth(addMonths(month, n));
      setMonthDay(null);
    }
  };

  // Resumen del día elegido en la vista mes.
  const summary = (day: ISODate) => {
    const done = doneOn(day);
    const planned = plannedOn(day);
    const lines: { label: string; value: string; color?: string | 'joint' }[] = [];
    if (day <= today) {
      const split = splitMinutes(done, memberIds);
      if (shared) {
        for (const p of people) {
          lines.push({
            label: p.name,
            value: `${split.individual.get(p.id) ?? 0} min`,
            color: p.color,
          });
        }
        lines.push({ label: 'En común', value: `${split.joint} min`, color: 'joint' });
      }
      lines.push({ label: 'Tareas hechas', value: `${done.length} · ${sumMinutes(done)} min` });
    }
    if (day >= today) {
      const f = forecastMinutes(planned, memberIds);
      if (shared && day > today) {
        for (const p of people) {
          lines.push({
            label: `${p.name} (previsto)`,
            value: `${f.perMember.get(p.id) ?? 0} min`,
            color: p.color,
          });
        }
      }
      lines.push({
        label: day === today ? 'Queda hoy' : 'Previsto',
        value: `${planned.length} · ${f.total} min`,
      });
    }
    return lines;
  };

  // Totales de un periodo: el mes, o la semana (0.101, lienzo 39, SR2). Siguen el filtro (SR4).
  const totals = (days: ISODate[]) => {
    const done = days.flatMap(doneOn);
    const split = splitMinutes(done, memberIds);
    const planned = days.filter((d) => d >= today).flatMap(plannedOn);
    return [
      { label: 'Hecho', value: `${done.length} tareas · ${sumMinutes(done)} min` },
      ...(planned.length > 0
        ? [{ label: 'Previsto (desde hoy)', value: `${sumMinutes(planned)} min` }]
        : []),
      ...(shared
        ? [
            ...people.map((p) => ({
              label: `${p.name} (con conjuntas)`,
              value: `${split.perMember.get(p.id) ?? 0} min · ${Math.round(
                (split.share.get(p.id) ?? 0) * 100,
              )} %`,
              color: p.color,
            })),
            { label: 'En común', value: `${split.joint} min`, color: 'joint' as const },
          ]
        : []),
    ];
  };
  // «¿Viene alguien?» (0.106, lienzo de UX 51.2, MV1 A): Visitas, junto a las ausencias.
  const absenceButton = (day: ISODate) =>
    day >= today && (
      <>
        <Button
          label="¿Viene alguien?"
          variant="secondary"
          onPress={() => router.push({ pathname: '/visitas', params: { day } })}
        />
        <Button
          label="Apuntar ausencia o vacaciones"
          variant="secondary"
          onPress={() => router.push({ pathname: '/ausencias', params: { day } })}
        />
      </>
    );

  // Pantallas anchas (0.91, PA1): el día elegido, a la derecha.
  const weekDay = (
    <>
      {awayOn(selected) && (
        <View style={styles.awayNote}>
          <View style={styles.awayBar} />
          <Text style={styles.legendText}>{awayOn(selected)}</Text>
        </View>
      )}
      {/* Resumen del día, como en Mes (0.101, lienzo 39, SR1 y SR3). */}
      <DaySummary lines={summary(selected)}>{absenceButton(selected)}</DaySummary>
      <DayDetail
        day={selected}
        today={today}
        done={doneOn(selected)}
        planned={plannedOn(selected)}
        routines={routinesFor(selected)}
        views={viewMap}
        people={people}
        collapsed={collapsed}
        onToggle={toggleSection}
        density={density}
      />
    </>
  );
  // «Todo el mes» (0.116, lienzo de UX 56, CM1 B): las tareas de cada día, plegables, para
  // replanificar sin pasar a Semana.
  const monthCount = (d: ISODate) =>
    (d <= today ? doneOn(d).length : 0) +
    (d >= today ? plannedOn(d).length + routinesFor(d).length : 0);
  const monthList = monthDays.filter((d) => monthCount(d) > 0);
  const monthTotal = monthList.reduce((n, d) => n + monthCount(d), 0);
  const selectMonthDay = (d: ISODate) => {
    setMonthDay(d);
    setLocal(db, WEEK_COLLAPSED_KEY, openMonthDay(collapsedSetting, d, today));
  };
  const monthAll = monthList.length > 0 && (
    <View style={{ gap: spacing.xs }}>
      <Text style={styles.section} accessibilityRole="header">
        Todo el mes · {monthTotal} {monthTotal === 1 ? 'tarea' : 'tareas'}
      </Text>
      {monthList.map((d) => {
        const open = monthDayOpen(d, today, collapsed);
        const label = `${formatShortDay(d)} · ${monthCount(d)}${d === today ? ' · hoy' : ''}`;
        return (
          <View key={d} style={{ gap: spacing.sm }}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              accessibilityLabel={`${formatLongDate(d)}, ${monthCount(d)}`}
              accessibilityHint={open ? 'Ocultar' : 'Mostrar'}
              onPress={() =>
                setLocal(db, WEEK_COLLAPSED_KEY, toggleMonthDay(collapsedSetting, d, today))
              }
              hitSlop={{ top: 6, bottom: 6 }}
              style={styles.monthDayHeader}
            >
              <Text style={[styles.monthDayLabel, d === monthDay && { color: colors.primary }]}>
                {label}
              </Text>
              <Ionicons
                name={open ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={colors.primaryDark}
              />
            </Pressable>
            {open && (
              <DayDetail
                bare
                day={d}
                today={today}
                done={doneOn(d)}
                planned={plannedOn(d)}
                routines={routinesFor(d)}
                views={viewMap}
                people={people}
                density={density}
              />
            )}
          </View>
        );
      })}
    </View>
  );
  const monthDayPanel = (
    <>
      {monthDay && monthOf(monthDay) === month && (
        <DaySummary lines={summary(monthDay)}>
          <Button
            label="Ver el día en la semana"
            variant="secondary"
            onPress={() => {
              setSelected(monthDay);
              setMode('week');
            }}
          />
          {absenceButton(monthDay)}
        </DaySummary>
      )}
      {monthAll}
    </>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <TwoPane
        enabled={panes}
        detail={
          <ScrollView contentContainerStyle={styles.content}>
            {mode === 'week' ? weekDay : monthDayPanel}
          </ScrollView>
        }
      >
        <ScrollView contentContainerStyle={styles.content} refreshControl={pull.refreshControl}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.subtitle}>Quién hizo qué y qué toca</Text>
              <Text
                accessibilityRole="header"
                style={styles.title}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                Calendario
              </Text>
            </View>
            {/* Imprimir la semana (0.95, QD2): para la nevera o quien no tiene móvil. */}
            <IconButton
              icon="print-outline"
              label="Imprimir la semana"
              onPress={() =>
                void printWeek({
                  householdName: household?.name ?? 'Casa',
                  monday: week[0],
                  today,
                  views,
                  people,
                  absences,
                }).catch(() => undefined)
              }
            />
          </View>
          {tip.show && (
            <TipCard
              mascot={mascot}
              title="Lo hecho y lo que viene"
              body="Toca un día para ver qué se hizo o qué toca. Si se te olvidó marcar algo, puedes apuntarlo en un día pasado."
              onDismiss={tip.dismiss}
            />
          )}

          <View style={styles.controls}>
            <Segmented
              label="Vista del calendario"
              options={[
                { value: 'week', label: 'Semana' },
                { value: 'month', label: 'Mes' },
              ]}
              value={mode}
              onChange={(m) => {
                if (m === 'month' && mode !== 'month') {
                  setMonth(monthOf(selected));
                  setMonthDay(selected);
                }
                setMode(m);
              }}
            />
            {shared && (
              <ViewButton
                text={filterLabel}
                a11y={`Ver las tareas de: ${filterLabel}. Cambiar`}
                active={filter.kind !== 'all'}
                onPress={() => setPicking(true)}
              />
            )}
          </View>

          <View style={styles.nav}>
            <IconButton icon="chevron-back" label="Anterior" onPress={() => shift(-1)} />
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={styles.period}>
                {mode === 'week' ? formatWeek(selected) : formatMonth(month)}
              </Text>
              {mode === 'week' && selected !== today && (
                <Text
                  accessibilityRole="button"
                  onPress={() => setSelected(today)}
                  style={styles.backToday}
                >
                  Volver a hoy
                </Text>
              )}
            </View>
            <IconButton icon="chevron-forward" label="Siguiente" onPress={() => shift(1)} />
          </View>

          {mode === 'week' ? (
            <>
              <View ref={weekAnchor} collapsable={false}>
                <WeekStrip
                  days={week}
                  today={today}
                  selected={selected}
                  onSelect={setSelected}
                  info={(d) => ({
                    dots: dayDots(doneOn(d), people),
                    forecastMinutes: sumMinutes(plannedOn(d)),
                    away: awayOn(d),
                  })}
                />
              </View>
              {shared && (
                <View style={styles.legend}>
                  {people.map((p) => (
                    <View key={p.id} style={styles.legendItem}>
                      <View style={[styles.dot, { backgroundColor: p.color }]} />
                      <Text style={styles.legendText}>{p.name}</Text>
                    </View>
                  ))}
                  <View style={styles.legendItem}>
                    <View style={[styles.dot, { backgroundColor: colors.both }]} />
                    <Text style={styles.legendText}>En común</Text>
                  </View>
                </View>
              )}
              {!panes && weekDay}
              <Text
                style={styles.section}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                Totales de la semana
              </Text>
              <DaySummary lines={totals(week)} />
            </>
          ) : (
            <>
              <MonthGrid
                month={month}
                today={today}
                selected={monthDay}
                doneMinutes={(d) => sumMinutes(doneOn(d))}
                forecastMinutes={(d) => sumMinutes(plannedOn(d))}
                onSelect={selectMonthDay}
                away={awayOn}
              />
              {!panes && monthDayPanel}
              <Text
                style={styles.section}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                Totales de {formatMonth(month)}
              </Text>
              <DaySummary lines={totals(monthDays)} />
            </>
          )}
        </ScrollView>
      </TwoPane>
      {pull.peek}
      <OptionSheet
        visible={picking}
        title="Ver las tareas de"
        options={[
          { value: 'all', label: 'Todo el hogar', hint: 'Lo de todas las personas' },
          ...people.map((p) => ({ value: p.id, label: p.name, hint: `Lo que hizo o le toca` })),
          { value: 'joint', label: 'En común', hint: 'Solo las de todo el hogar a la vez' },
        ]}
        value={filter.kind === 'member' ? filter.id : filter.kind}
        onPick={(v) => {
          setFilter(v === 'all' || v === 'joint' ? { kind: v } : { kind: 'member', id: v });
          setPicking(false);
        }}
        onClose={() => setPicking(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 60, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center' },
  subtitle: { fontSize: 13, color: colors.textSecondary },
  title: {
    fontSize: heading(26),
    lineHeight: heading(31),
    fontFamily: fonts.heading,
    color: colors.ink,
  },
  controls: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  backToday: { fontSize: 13, fontWeight: '700', color: colors.primary, paddingVertical: 2 },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  period: { fontSize: 16, fontWeight: '700', color: colors.ink },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendText: { fontSize: 12, color: colors.textSecondary },
  awayNote: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  awayBar: { width: 16, height: 5, borderRadius: 2, backgroundColor: colors.vacation },
  dot: { width: 8, height: 8, borderRadius: 4 },
  section: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.textSecondary,
  },
  monthDayHeader: { flexDirection: 'row', alignItems: 'center', minHeight: 32 },
  monthDayLabel: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.primaryDark,
  },
});
