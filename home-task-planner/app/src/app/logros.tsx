import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { ACHIEVEMENTS_DEMO_KEY, achievementsData } from '@/db/achievementsData';
import { challengesData } from '@/db/challengesData';
import { db } from '@/db/client';
import { useLocalSetting, useTaskViews } from '@/db/hooks';
import {
  clearHouseChallenge,
  houseChallengeOptions,
  houseChallengeState,
  startHouseChallenge,
} from '@/db/houseChallenge';
import { todayLists } from '@/db/views';
import { type FamilyProgress, type WeekDot } from '@/domain/achievements';
import {
  PERIOD_LABEL,
  PERIOD_TIER,
  type Challenge,
  type Period,
  type Tier,
} from '@/domain/challenges';
import { formatDateWithYear, type ISODate } from '@/domain/dates';
import { parseTrophyCase, showcase, TIERS, TROPHY_CASE_KEY } from '@/domain/trophyCase';
import { useToday } from '@/lib/useToday';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button, Card, ProgressBar, SectionTitle } from '@/ui/components';
import { Medal, TrophyCup } from '@/ui/Medal';
import { useCountUp, useFirstVisit } from '@/ui/reveal';
import { colors, fonts, heading, radius, spacing } from '@/ui/theme';
import { TIER_COLOR, TIER_DEEP, TIER_LABEL } from '@/ui/trophies';

/** Naranja de la llama de la racha (fijo en los dos temas, como los metales). */
const FLAME = '#E8672F';
const LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const PERIODS: Period[] = ['dia', 'semana', 'mes'];
const RING_LABEL: Record<Period, string> = { dia: 'Hoy', semana: 'Semana', mes: 'Mes' };

const reachedCount = (p: FamilyProgress) => p.family.levels.filter((l) => p.value >= l).length;

/**
 * Logros del hogar (espec. HU11.5; rehecha en la 0.107, lienzo de UX 52.1, LG1–LG4 A): la racha
 * con su semana, la vitrina de trofeos, lo siguiente, los retos en tres anillos de su metal, el
 * reto del hogar y los logros como medallas de platino. Todo del hogar entero, sin ranking.
 */
export default function LogrosScreen() {
  const today = useToday();
  const { views } = useTaskViews(today);
  const demoSetting = useLocalSetting(ACHIEVEMENTS_DEMO_KEY);
  const caseRaw = useLocalSetting(TROPHY_CASE_KEY);
  const data = useMemo(
    () => achievementsData(db, today),
    // Se recalcula cuando cambian las tareas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today, views, demoSetting],
  );
  const { totals, list, demo, week, dates } = data;
  const lists = todayLists(views);
  const todayClear = lists.overdue.length + lists.today.length === 0;
  const challenges = useMemo(
    () => challengesData(db, today, todayClear),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today, views, todayClear],
  );
  const [houseTick, setHouseTick] = useState(0);
  const house = useMemo(
    () => houseChallengeState(db, today),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today, views, houseTick],
  );
  const houseOptions = useMemo(
    () => houseChallengeOptions(db),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [views],
  );

  const platinum = list.reduce((n, p) => n + reachedCount(p), 0);
  const platinumLast = Object.values(dates).sort().pop() ?? null;
  const trophies = showcase(parseTrophyCase(caseRaw), platinum, platinumLast);

  const next = list
    .filter((p) => p.next !== null)
    .sort((a, b) => 1 - a.value / a.next! - (1 - b.value / b.next!))[0];

  const { current, best } = totals.runs;
  // La primera vez que se abre (0.76): la racha cuenta hacia arriba.
  const reveal = useFirstVisit('logros');
  const shown = useCountUp(current, reveal);

  const [sheet, setSheet] = useState<
    | { kind: 'how' }
    | { kind: 'period'; period: Period }
    | { kind: 'family'; id: string }
    | { kind: 'house' }
    | null
  >(null);
  const [trophyInfo, setTrophyInfo] = useState<Tier | null>(null);
  const close = () => setSheet(null);

  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        {demo && (
          <Text style={styles.demo}>
            Modo de prueba: los valores son simulados. Se cambian y se quitan en Ajustes › Versión.
          </Text>
        )}

        <Card style={styles.hero}>
          <View style={styles.heroTop}>
            <Ionicons name="flame" size={30} color={FLAME} />
            <Text
              style={styles.big}
              accessibilityLabel={`${current} ${current === 1 ? 'día' : 'días'} al día seguidos`}
            >
              {shown}
            </Text>
          </View>
          <Text style={styles.heroLabel}>
            {current === 1 ? 'día al día seguido' : 'días al día seguidos'}
          </Text>
          <View style={styles.week} accessible accessibilityLabel={weekLabel(week)}>
            {week.map((d, i) => (
              <WeekDotView key={d.day} letter={LETTERS[i]} dot={d.dot} />
            ))}
          </View>
          <Text style={styles.help}>
            Mejor racha: {best} {best === 1 ? 'día' : 'días'}
          </Text>
        </Card>

        <View style={styles.showcase}>
          {TIERS.map((t) => (
            <Pressable
              key={t}
              accessibilityRole="button"
              accessibilityLabel={`${trophies.counts[t]} ${trophies.counts[t] === 1 ? 'trofeo' : 'trofeos'} de ${TIER_LABEL[t]}. Ver cuándo fue el último`}
              onPress={() => setTrophyInfo(trophyInfo === t ? null : t)}
              style={({ pressed }) => [
                styles.trophy,
                trophyInfo === t && { borderColor: TIER_DEEP[t] },
                pressed && { opacity: 0.8 },
              ]}
            >
              <TrophyCup tier={t} dim={trophies.counts[t] === 0} />
              <Text style={styles.trophyCount}>{trophies.counts[t]}</Text>
              <Text style={styles.trophyLabel}>{TIER_LABEL[t]}</Text>
            </Pressable>
          ))}
        </View>
        {trophyInfo && (
          <Text style={styles.help} accessibilityLiveRegion="polite">
            {trophyLine(trophyInfo, trophies.last[trophyInfo] ?? null)}
          </Text>
        )}

        {next && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Lo siguiente: ${next.family.title}, ${next.family.label(next.next!)}. Llevas ${next.value} de ${next.next}`}
            onPress={() => setSheet({ kind: 'family', id: next.family.id })}
            style={({ pressed }) => [styles.next, pressed && { opacity: 0.85 }]}
          >
            <Medal
              familyId={next.family.id}
              on={next.reached !== null}
              progress={next.value / next.next!}
              size={48}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.nextTitle}>
                Lo siguiente: {next.family.title} · {next.family.label(next.next!)}
              </Text>
              <Text style={styles.help}>
                {next.value} de {next.next}
              </Text>
            </View>
          </Pressable>
        )}

        <View style={styles.sectionRow}>
          <SectionTitle>Retos del hogar</SectionTitle>
          <Pressable
            accessibilityRole="button"
            hitSlop={12}
            onPress={() => setSheet({ kind: 'how' })}
          >
            <Text style={styles.link}>ⓘ Cómo funciona</Text>
          </Pressable>
        </View>
        <View style={styles.rings}>
          {PERIODS.map((period) => {
            const l = challenges.filter((c) => c.period === period);
            const done = l.filter((c) => c.done).length;
            const tier = PERIOD_TIER[period];
            return (
              <Pressable
                key={period}
                accessibilityRole="button"
                accessibilityLabel={`${PERIOD_LABEL[period]}: ${done} de ${l.length} retos. Trofeos de ${TIER_LABEL[tier]}. Ver los retos`}
                onPress={() => setSheet({ kind: 'period', period })}
                style={({ pressed }) => [styles.ringCard, pressed && { opacity: 0.85 }]}
              >
                <Ring
                  value={l.length ? done / l.length : 0}
                  tier={tier}
                  text={`${done}/${l.length}`}
                />
                <Text style={styles.ringLabel}>{RING_LABEL[period]}</Text>
                <Text style={[styles.ringTier, { color: TIER_DEEP[tier] }]}>
                  {TIER_LABEL[tier]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => setSheet({ kind: 'house' })}
          style={({ pressed }) => [styles.houseCard, pressed && { opacity: 0.85 }]}
        >
          <TrophyCup tier="oro" size={30} dim={!house || (!house.done && house.expired)} />
          <View style={{ flex: 1, gap: 2 }}>
            {house && !house.expired ? (
              <>
                <Text style={styles.nextTitle}>
                  {house.done ? '¡Conseguido! ' : ''}
                  {house.def.title}
                </Text>
                <Text style={styles.help}>
                  {house.def.goal(house.target)} · {house.value} de {house.target}
                  {house.done
                    ? ''
                    : ` · ${house.daysLeft} ${house.daysLeft === 1 ? 'día' : 'días'}`}
                </Text>
                {!house.done && <ProgressBar value={house.value / house.target} height={4} />}
              </>
            ) : (
              <>
                <Text style={styles.nextTitle}>Un reto para todo el hogar</Text>
                <Text style={styles.help}>
                  {house?.expired
                    ? `«${house.def.title}» acabó sin llegar. No pasa nada: elegid otro cuando queráis.`
                    : 'Elegid uno juntos. Cuenta lo que haga cualquiera y da un trofeo de oro.'}
                </Text>
              </>
            )}
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
        </Pressable>

        <SectionTitle>Logros</SectionTitle>
        <View style={styles.medals}>
          {list.map((p) => (
            <Pressable
              key={p.family.id}
              accessibilityRole="button"
              accessibilityLabel={`${p.family.title}: ${reachedCount(p)} de ${p.family.levels.length} niveles de platino. Ver los niveles`}
              onPress={() => setSheet({ kind: 'family', id: p.family.id })}
              style={({ pressed }) => [styles.medalCell, pressed && { opacity: 0.8 }]}
            >
              <Medal
                familyId={p.family.id}
                on={p.reached !== null}
                progress={p.next ? p.value / p.next : null}
              />
              <Text style={styles.medalTitle} numberOfLines={2}>
                {p.family.title}
              </Text>
              <Stars n={reachedCount(p)} of={p.family.levels.length} />
            </Pressable>
          ))}
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/historia')}
          style={({ pressed }) => [styles.linkRow, pressed && { opacity: 0.8 }]}
        >
          <Ionicons name="time-outline" size={20} color={colors.ink} />
          <Text style={styles.linkRowText}>Vuestra historia</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/armario')}
          style={({ pressed }) => [styles.linkRow, pressed && { opacity: 0.8 }]}
        >
          <Ionicons name="shirt-outline" size={20} color={colors.ink} />
          <Text style={styles.linkRowText}>El armario de Hogarín</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
        </Pressable>
      </ScrollView>

      <BottomSheet visible={sheet?.kind === 'how'} onClose={close}>
        <HowItWorks />
      </BottomSheet>
      <BottomSheet visible={sheet?.kind === 'period'} onClose={close}>
        {sheet?.kind === 'period' && (
          <PeriodSheet
            period={sheet.period}
            list={challenges.filter((c) => c.period === sheet.period)}
          />
        )}
      </BottomSheet>
      <BottomSheet visible={sheet?.kind === 'family'} onClose={close}>
        {sheet?.kind === 'family' && (
          <FamilySheet p={list.find((x) => x.family.id === sheet.id)!} dates={dates} />
        )}
      </BottomSheet>
      <BottomSheet visible={sheet?.kind === 'house'} onClose={close}>
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>Reto del hogar</Text>
          <Text style={styles.help}>
            Uno a la vez, para todo el hogar. Lo puede elegir o cambiar cualquiera y lo ven todos.
            Si no se llega, no pasa nada.
          </Text>
          {houseOptions.length === 0 && (
            <Text style={styles.help}>
              Añade tareas en más de una habitación para poder elegir un reto.
            </Text>
          )}
          {houseOptions.map((o) => {
            const active = house?.def.id === o.def.id && !house.expired && !house.done;
            return (
              <Pressable
                key={o.def.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  startHouseChallenge(db, o.def.id, today);
                  setHouseTick((n) => n + 1);
                  close();
                }}
                style={({ pressed }) => [
                  styles.option,
                  active && { borderColor: colors.primary },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Ionicons name={o.def.icon} size={22} color={colors.ink} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.nextTitle}>{o.def.title}</Text>
                  <Text style={styles.help}>
                    {o.def.goal(o.target)} · {o.def.days} días
                  </Text>
                </View>
                {active && <Ionicons name="checkmark" size={20} color={colors.primary} />}
              </Pressable>
            );
          })}
          {house && !house.expired && !house.done && (
            <Button
              label="Dejar el reto"
              variant="secondary"
              onPress={() => {
                clearHouseChallenge(db);
                setHouseTick((n) => n + 1);
                close();
              }}
            />
          )}
        </View>
      </BottomSheet>
    </>
  );
}

function weekLabel(week: { dot: WeekDot }[]): string {
  const ok = week.filter((d) => d.dot === 'ok').length;
  const rest = week.some((d) => d.dot === 'rest');
  return `Esta semana: ${ok} ${ok === 1 ? 'día' : 'días'} al día${rest ? ' y un día de respiro' : ''}`;
}

function trophyLine(t: Tier, last: ISODate | null): string {
  const what =
    t === 'platino'
      ? 'Los de platino son los niveles de logros.'
      : t === 'oro'
        ? 'Los de oro son los retos del mes y el reto del hogar.'
        : t === 'plata'
          ? 'Los de plata son los retos de la semana.'
          : 'Los de bronce son los retos de hoy.';
  const when = last
    ? ` El último, el ${formatDateWithYear(last)}.`
    : ' Aún ninguno desde la 0.107.';
  return `${what}${when}`;
}

function WeekDotView({ letter, dot }: { letter: string; dot: WeekDot }) {
  const filled = dot === 'ok' || dot === 'rest';
  const bg = dot === 'ok' ? FLAME : dot === 'rest' ? colors.sunflower : 'transparent';
  const border =
    dot === 'today'
      ? FLAME
      : dot === 'late'
        ? colors.control
        : dot === 'future'
          ? colors.track
          : colors.track;
  return (
    <View
      style={[
        styles.dot,
        { backgroundColor: bg, borderColor: filled ? bg : border },
        dot === 'off' && { borderStyle: 'dashed' },
      ]}
    >
      <Text
        style={[
          styles.dotText,
          {
            color: dot === 'rest' ? colors.onSunflower : filled ? '#FFFFFF' : colors.textSecondary,
          },
        ]}
      >
        {dot === 'late' ? '·' : letter}
      </Text>
    </View>
  );
}

function Ring({ value, tier, text }: { value: number; tier: Tier; text: string }) {
  return (
    <View style={styles.ringWrap}>
      <RingSvg value={value} color={TIER_COLOR[tier]} />
      <Text style={styles.ringText}>{text}</Text>
    </View>
  );
}

function RingSvg({ value, color }: { value: number; color: string }) {
  const size = 64;
  const stroke = 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.min(Math.max(value, 0), 1);
  return (
    <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={colors.track}
        strokeWidth={stroke}
        fill="none"
      />
      {v > 0 && (
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${c * v} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      )}
    </Svg>
  );
}

function Stars({ n, of }: { n: number; of: number }) {
  return (
    <Text style={styles.stars} accessible={false}>
      <Text style={{ color: TIER_DEEP.platino }}>{'★'.repeat(n)}</Text>
      <Text style={{ color: colors.control }}>{'☆'.repeat(Math.max(0, of - n))}</Text>
    </Text>
  );
}

function HowItWorks() {
  const rows: {
    icon: React.ComponentProps<typeof Ionicons>['name'];
    color: string;
    title: string;
    body: string;
  }[] = [
    {
      icon: 'flame',
      color: FLAME,
      title: 'Racha',
      body: 'Un día cuenta si al acabarlo no queda nada vencido de días anteriores. Las vacaciones del hogar no cuentan ni la rompen. Cada semana hay un día de respiro (en amarillo): un fallo que no la rompe.',
    },
    {
      icon: 'trophy',
      color: TIER_COLOR.oro,
      title: 'Retos',
      body: 'Tres cada día (bronce), cada semana (plata) y cada mes (oro). Vuelven a empezar solos. El reto del hogar lo elegís juntos y también da oro.',
    },
    {
      icon: 'medal',
      color: TIER_DEEP.platino,
      title: 'Logros',
      body: 'Metas para siempre, con niveles de platino: una estrella por nivel. Se quedan aunque bajéis el ritmo.',
    },
  ];
  return (
    <View style={styles.sheet}>
      <Text style={styles.sheetTitle}>Cómo funciona</Text>
      {rows.map((r) => (
        <View key={r.title} style={styles.howRow}>
          <Ionicons name={r.icon} size={22} color={r.color} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.nextTitle}>{r.title}</Text>
            <Text style={styles.help}>{r.body}</Text>
          </View>
        </View>
      ))}
      <View style={styles.legend}>
        {TIERS.map((t) => (
          <View key={t} style={styles.legendItem}>
            <TrophyCup tier={t} size={22} />
            <Text style={styles.help}>{TIER_LABEL[t]}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.help}>
        Todo es del hogar entero: no hay puntos por persona ni clasificación.
      </Text>
    </View>
  );
}

function PeriodSheet({ period, list }: { period: Period; list: Challenge[] }) {
  const tier = PERIOD_TIER[period];
  return (
    <View style={styles.sheet}>
      <Text style={styles.sheetTitle}>
        {PERIOD_LABEL[period]} · trofeos de {TIER_LABEL[tier]}
      </Text>
      {list.map((c) => (
        <View
          key={c.id}
          style={styles.challenge}
          accessible
          accessibilityLabel={`${c.title}: ${c.description}. ${c.done ? 'Conseguido' : `${c.value} de ${c.target}`}`}
        >
          <TrophyCup tier={tier} size={26} dim={!c.done} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[styles.nextTitle, !c.done && { color: colors.textSecondary }]}>
              {c.title}
            </Text>
            <Text style={styles.help}>
              {c.description}
              {c.done ? ' · Conseguido' : c.target > 1 ? ` · ${c.value} de ${c.target}` : ''}
            </Text>
            {!c.done && c.target > 1 && <ProgressBar value={c.value / c.target} height={4} />}
          </View>
        </View>
      ))}
    </View>
  );
}

function FamilySheet({ p, dates }: { p: FamilyProgress; dates: Record<string, ISODate> }) {
  return (
    <ScrollView style={{ maxHeight: 560 }} contentContainerStyle={styles.sheet}>
      <View style={styles.howRow}>
        <Medal familyId={p.family.id} on={p.reached !== null} progress={null} size={56} />
        <View style={{ flex: 1 }}>
          <Text style={styles.sheetTitle}>{p.family.title}</Text>
          <Text style={styles.help}>
            {reachedCount(p)} de {p.family.levels.length} niveles de platino · llevas {p.value}
          </Text>
        </View>
      </View>
      {p.family.levels.map((l) => {
        const on = p.value >= l;
        const date = dates[`${p.family.id}:${l}`];
        return (
          <View key={l} style={styles.level}>
            <Ionicons
              name={on ? 'checkmark-circle' : 'ellipse-outline'}
              size={22}
              color={on ? TIER_DEEP.platino : colors.control}
            />
            <Text style={[styles.levelText, !on && { color: colors.textSecondary }]}>
              {p.family.label(l)}
            </Text>
            <Text style={styles.help}>
              {on
                ? date
                  ? formatDateWithYear(date)
                  : 'conseguido'
                : l === p.next
                  ? `faltan ${l - p.value}`
                  : ''}
            </Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: 60, gap: spacing.md },
  hero: { gap: spacing.xs, alignItems: 'center', paddingVertical: spacing.lg },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  big: { fontSize: heading(44), fontFamily: fonts.heading, color: colors.ink },
  heroLabel: { fontSize: 16, fontWeight: '600', color: colors.ink },
  week: { flexDirection: 'row', gap: 6, marginVertical: spacing.xs },
  dot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotText: { fontSize: 12, fontWeight: '700' },
  showcase: { flexDirection: 'row', gap: spacing.sm },
  trophy: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  trophyCount: { fontSize: 18, fontFamily: fonts.heading, color: colors.ink },
  trophyLabel: { fontSize: 12, color: colors.textSecondary },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
  },
  nextTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  link: { fontSize: 14, fontWeight: '700', color: colors.primaryDark },
  rings: { flexDirection: 'row', gap: spacing.sm },
  ringCard: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  ringWrap: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  ringText: { fontSize: 16, fontFamily: fonts.heading, color: colors.ink },
  ringLabel: { fontSize: 14, fontWeight: '700', color: colors.ink },
  ringTier: { fontSize: 12, fontWeight: '600' },
  houseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  medals: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md },
  medalCell: { width: '33.33%', alignItems: 'center', gap: 2, paddingHorizontal: 4 },
  // Dos líneas: «Horas cuidando la casa» no cabe en una (revisión visual, tablero 54).
  medalTitle: { fontSize: 13, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  stars: { fontSize: 12, letterSpacing: 1 },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  linkRowText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.ink },
  sheet: { gap: spacing.md, paddingBottom: spacing.md },
  sheetTitle: { fontSize: 18, fontFamily: fonts.heading, color: colors.ink },
  howRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  legend: { flexDirection: 'row', justifyContent: 'space-around' },
  legendItem: { alignItems: 'center', gap: 2 },
  challenge: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.track,
  },
  level: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 40 },
  levelText: { flex: 1, fontSize: 15, color: colors.ink },
  demo: { fontSize: 13, fontWeight: '600', color: colors.warningText },
  help: { fontSize: 13, lineHeight: 19, color: colors.textSecondary },
});
