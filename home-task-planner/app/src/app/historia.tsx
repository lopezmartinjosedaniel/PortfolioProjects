import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ACHIEVEMENTS_DEMO_KEY, achievementsData } from '@/db/achievementsData';
import { db } from '@/db/client';
import { useLocalSetting, useTaskViews } from '@/db/hooks';
import { formatDateWithYear } from '@/domain/dates';
import { milestones } from '@/domain/history';
import { useToday } from '@/lib/useToday';
import { EmptyState } from '@/ui/components';
import { colors, fonts, spacing } from '@/ui/theme';
import { TIER_COLOR, TIER_DEEP } from '@/ui/trophies';

/** Vuestra historia (0.107, GM4 A): los hitos del hogar con su fecha. */
export default function HistoriaScreen() {
  const today = useToday();
  const { views } = useTaskViews(today);
  const demo = useLocalSetting(ACHIEVEMENTS_DEMO_KEY);
  const list = useMemo(
    () => {
      const d = achievementsData(db, today);
      return milestones(d.dates, d.since);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today, views, demo],
  );
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.intro}>Lo que habéis conseguido juntos, con su fecha.</Text>
      {list.length === 0 && (
        <EmptyState title="Aún no hay hitos" body="Aparecerán aquí con cada logro." />
      )}
      {list.map((m, i) => (
        <View
          key={`${m.day}-${m.title}`}
          style={styles.item}
          accessible
          accessibilityLabel={`${m.title}. ${m.detail}. ${formatDateWithYear(m.day)}`}
        >
          <View style={styles.rail}>
            <View style={styles.dot} />
            {i < list.length - 1 && <View style={styles.line} />}
          </View>
          <View style={styles.text}>
            <Text style={styles.title}>{m.title}</Text>
            <Text style={styles.detail}>
              {formatDateWithYear(m.day)} · {m.detail}
            </Text>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: 60 },
  intro: { fontSize: 14, color: colors.textSecondary, marginBottom: spacing.md },
  item: { flexDirection: 'row', gap: spacing.md },
  rail: { width: 16, alignItems: 'center' },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    marginTop: 4,
    backgroundColor: TIER_COLOR.platino,
    borderWidth: 2,
    borderColor: TIER_DEEP.platino,
  },
  line: { flex: 1, width: 2, backgroundColor: colors.track, marginVertical: 2 },
  text: { flex: 1, paddingBottom: spacing.lg, gap: 2 },
  title: { fontSize: 16, fontFamily: fonts.heading, color: colors.ink },
  detail: { fontSize: 13, color: colors.textSecondary },
});
