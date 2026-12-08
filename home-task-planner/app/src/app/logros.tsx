import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ACHIEVEMENTS_DEMO_KEY, achievementsData } from '@/db/achievementsData';
import { db } from '@/db/client';
import { useLocalSetting, useTaskViews } from '@/db/hooks';
import { useToday } from '@/lib/useToday';
import { Card, ProgressBar, SectionTitle } from '@/ui/components';
import { colors, spacing } from '@/ui/theme';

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
  const { current, best, total } = totals.runs;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {demo && (
        <Text style={styles.demo}>
          Modo de prueba: los valores son simulados. Se cambian y se quitan en Hogar.
        </Text>
      )}
      <Card style={styles.hero}>
        <Text style={styles.big}>
          {current}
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

      <SectionTitle>Logros</SectionTitle>
      {list.map((p) => (
        <Card key={p.family.id} style={{ gap: spacing.sm }}>
          <View style={styles.row}>
            <Text style={styles.title}>{p.family.title}</Text>
            <Text style={styles.stars} accessibilityLabel={`${levelsReached(p)} niveles`}>
              {p.family.levels.map((l) => (p.value >= l ? '★' : '☆')).join('')}
            </Text>
          </View>
          <Text style={styles.body}>{p.reached ? p.family.label(p.reached) : 'Aún ninguno'}</Text>
          {p.next ? (
            <>
              <ProgressBar value={Math.min(1, p.value / p.next)} />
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

const levelsReached = (p: { value: number; family: { levels: number[] } }) =>
  p.family.levels.filter((l) => p.value >= l).length;

const styles = StyleSheet.create({
  content: { padding: spacing.xl, paddingBottom: 60, gap: spacing.md },
  hero: { gap: spacing.xs, alignItems: 'center', paddingVertical: spacing.xl },
  big: { fontSize: 44, fontWeight: '800', color: colors.primaryDark },
  unit: { fontSize: 20, fontWeight: '600' },
  heroLabel: { fontSize: 16, fontWeight: '600', color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 16, fontWeight: '700', color: colors.ink },
  stars: { fontSize: 16, color: colors.statusPending, letterSpacing: 2 },
  body: { fontSize: 14, color: colors.ink },
  demo: { fontSize: 13, fontWeight: '600', color: colors.warningText },
  help: { fontSize: 13, lineHeight: 19, color: colors.textSecondary, textAlign: 'left' },
});
