import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ACHIEVEMENTS_DEMO_KEY, achievementsData } from '@/db/achievementsData';
import { db } from '@/db/client';
import { challengesData } from '@/db/challengesData';
import { useLocalSetting, useTaskViews } from '@/db/hooks';
import { todayLists } from '@/db/views';
import { PERIOD_LABEL, type Challenge, type Period } from '@/domain/challenges';
import { TIER_COLOR, TIER_LABEL } from '@/ui/trophies';
import { useToday } from '@/lib/useToday';
import { Card, ProgressBar, SectionTitle } from '@/ui/components';
import { useCountUp, useFirstVisit } from '@/ui/reveal';
import { colors, fonts, spacing, heading } from '@/ui/theme';

/** Logros del hogar (espec. HU11.5): rachas y metas del hogar entero, sin ranking. */
export default function LogrosScreen() {
  const today = useToday();
  const { views } = useTaskViews(today);
  const demoSetting = useLocalSetting(ACHIEVEMENTS_DEMO_KEY);
  const { totals, list, demo } = useMemo(
    () => achievementsData(db, today),
    // Se recalcula cuando cambian las tareas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today, views, demoSetting],
  );
  const lists = todayLists(views);
  const todayClear = lists.overdue.length + lists.today.length === 0;
  const challenges = useMemo(
    () => challengesData(db, today, todayClear),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today, views, todayClear],
  );
  const { current, best, total } = totals.runs;
  // La primera vez que se abre (0.76): la racha cuenta hacia arriba y las barras se llenan.
  const reveal = useFirstVisit('logros');
  const shown = useCountUp(current, reveal);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {demo && (
        <Text style={styles.demo}>
          Modo de prueba: los valores son simulados. Se cambian y se quitan en Ajustes › Versión.
        </Text>
      )}
      <Card style={styles.hero}>
        <Text
          style={styles.big}
          accessibilityLabel={`${current} ${current === 1 ? 'día' : 'días'}`}
        >
          {shown}
          <Text style={styles.unit}> {current === 1 ? 'día' : 'días'}</Text>
        </Text>
        <Text style={styles.heroLabel}>al día seguidos</Text>
        <Text style={styles.help}>
          Mejor racha: {best} · {total} {total === 1 ? 'día' : 'días'} al día en total
        </Text>
        <Text style={styles.help}>
          Un día está al día si al acabarlo no quedaba nada vencido de días anteriores. Las
          vacaciones del hogar no cuentan ni rompen la racha.
        </Text>
      </Card>

      {(['dia', 'semana', 'mes'] as Period[]).map((period) => {
        const list = challenges.filter((c) => c.period === period);
        return (
          <View key={period} style={{ gap: spacing.sm }}>
            <SectionTitle>
              Retos · {PERIOD_LABEL[period]} · {list.filter((c) => c.done).length}/{list.length}
            </SectionTitle>
            <Card style={{ gap: spacing.md }}>
              {list.map((c) => (
                <ChallengeRow key={c.id} challenge={c} />
              ))}
            </Card>
          </View>
        );
      })}

      <SectionTitle>Logros</SectionTitle>
      {list.map((p, i) => (
        <Card key={p.family.id} style={{ gap: spacing.sm }}>
          <View style={styles.row}>
            <Text style={styles.title}>{p.family.title}</Text>
            <Text
              style={styles.stars}
              accessibilityLabel={`${levelsReached(p)} de ${p.family.levels.length} niveles`}
            >
              {p.family.levels.map((l) => (p.value >= l ? '★' : '☆')).join('')}
            </Text>
          </View>
          <Text style={styles.body}>{p.reached ? p.family.label(p.reached) : 'Aún ninguno'}</Text>
          {p.next ? (
            <>
              <ProgressBar value={Math.min(1, p.value / p.next)} grow={reveal} index={i} />
              <Text style={styles.help}>
                Siguiente: {p.family.label(p.next)} ({p.value} de {p.next})
              </Text>
            </>
          ) : (
            <Text style={styles.help}>¡Todos conseguidos!</Text>
          )}
        </Card>
      ))}
    </ScrollView>
  );
}

function ChallengeRow({ challenge: c }: { challenge: Challenge }) {
  const color = TIER_COLOR[c.tier];
  return (
    <View
      style={{ gap: 4 }}
      accessible
      accessibilityLabel={`${c.title}: ${c.description}. ${c.done ? 'Conseguido' : `${c.value} de ${c.target}`}. Trofeo de ${TIER_LABEL[c.tier]}`}
    >
      <View style={styles.row}>
        <Text style={[styles.title, !c.done && { color: colors.textSecondary }]}>
          {c.done ? '🏆 ' : ''}
          {c.title}
        </Text>
        <Text style={[styles.tier, { color: c.done ? colors.ink : colors.control }]}>
          <Text style={{ color: c.done ? color : colors.control }}>●</Text> {TIER_LABEL[c.tier]}
        </Text>
      </View>
      <Text style={styles.help}>
        {c.description}
        {c.target > 1 ? ` · ${c.value} de ${c.target}` : ''}
      </Text>
      {!c.done && c.target > 1 && <ProgressBar value={c.value / c.target} height={4} />}
    </View>
  );
}

const levelsReached = (p: { value: number; family: { levels: number[] } }) =>
  p.family.levels.filter((l) => p.value >= l).length;

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: 60, gap: spacing.md },
  hero: { gap: spacing.xs, alignItems: 'center', paddingVertical: spacing.xl },
  big: { fontSize: heading(44), fontFamily: fonts.heading, color: colors.primaryDark },
  unit: { fontSize: 20, fontWeight: '600' },
  heroLabel: { fontSize: 16, fontWeight: '600', color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 16, fontWeight: '700', color: colors.ink },
  stars: { fontSize: 16, color: colors.statusPending, letterSpacing: 2 },
  body: { fontSize: 14, color: colors.ink },
  tier: { fontSize: 12, fontWeight: '600' },
  demo: { fontSize: 13, fontWeight: '600', color: colors.warningText },
  help: { fontSize: 13, lineHeight: 19, color: colors.textSecondary, textAlign: 'left' },
});
