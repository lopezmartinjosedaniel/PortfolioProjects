import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useHousehold, useTaskViews } from '@/db/hooks';
import { houseCleanliness, type RoomView } from '@/db/views';
import { formatRelativeDay } from '@/domain/dates';
import { useToday } from '@/lib/useToday';
import { ProgressBar } from '@/ui/components';
import { colors, radius, spacing } from '@/ui/theme';

const pct = (v: number) => `${Math.round(v * 100)}%`;
const tone = (v: number) =>
  v < 0.5 ? colors.urgencyHigh : v < 0.7 ? colors.urgencyMid : colors.urgencyLow;
const toneText = (v: number) =>
  v < 0.5 ? colors.danger : v < 0.7 ? colors.warningText : colors.primaryDark;

function pendingLabel(r: RoomView) {
  if (r.taskCount === 0) return 'Sin tareas';
  if (r.overdue > 0) return r.overdue === 1 ? '1 vencida' : `${r.overdue} vencidas`;
  if (r.pending > 0) return r.pending === 1 ? '1 para hoy' : `${r.pending} para hoy`;
  return 'Al día';
}

export default function HabitacionesScreen() {
  const today = useToday();
  const { household } = useHousehold();
  const { roomViews } = useTaskViews(today);
  const house = houseCleanliness(roomViews);
  const worst = [...roomViews]
    .filter((r) => r.taskCount > 0 && r.cleanliness < 0.5)
    .sort((a, b) => a.cleanliness - b.cleanliness)
    .slice(0, 2)
    .map((r) => r.name);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View>
          <Text style={styles.subtitle}>{household?.name}</Text>
          <Text accessibilityRole="header" style={styles.title}>
            Habitaciones
          </Text>
        </View>

        <View style={styles.summary}>
          <Text style={styles.summaryPct}>{pct(house)}</Text>
          <Text style={styles.summaryText}>
            Estado general de la casa.{' '}
            {worst.length > 0
              ? `${worst.join(' y ')} necesitan atención.`
              : 'Todo bastante al día.'}
          </Text>
        </View>

        <View style={styles.grid}>
          {roomViews.map((r) => (
            <Pressable
              key={r.id}
              accessibilityRole="button"
              accessibilityLabel={`${r.name}, ${pct(r.cleanliness)}, ${pendingLabel(r)}`}
              onPress={() => router.push({ pathname: '/habitacion/[id]', params: { id: r.id } })}
              style={({ pressed }) => [styles.card, pressed && { opacity: 0.8 }]}
            >
              <View style={styles.cardHead}>
                <Text style={styles.cardName} numberOfLines={1}>
                  {r.name}
                </Text>
                <Text style={[styles.cardPct, { color: toneText(r.cleanliness) }]}>
                  {pct(r.cleanliness)}
                </Text>
              </View>
              <ProgressBar value={r.cleanliness} color={tone(r.cleanliness)} />
              <Text style={styles.cardMeta}>{pendingLabel(r)}</Text>
              {r.next && (
                <Text style={styles.cardNext} numberOfLines={2}>
                  Próxima: {r.next.title} (
                  {formatRelativeDay(r.next.due < today ? today : r.next.due, today)})
                </Text>
              )}
            </Pressable>
          ))}
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/habitacion/nueva')}
          style={({ pressed }) => [styles.add, pressed && { opacity: 0.7 }]}
        >
          <Text style={styles.addLabel}>+ Añadir habitación</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, paddingBottom: spacing.xxl * 2, gap: spacing.lg },
  subtitle: { fontSize: 13, color: colors.textSecondary },
  title: { fontSize: 30, fontWeight: '700', color: colors.ink, marginTop: 2 },
  summary: {
    backgroundColor: colors.ink,
    borderRadius: radius.lg,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  summaryPct: { fontSize: 34, fontWeight: '700', color: colors.surface },
  summaryText: { flex: 1, fontSize: 13, lineHeight: 19, color: colors.onInkMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  card: {
    width: '47.8%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 14,
    gap: spacing.sm,
  },
  cardHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.xs,
  },
  cardName: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.ink },
  cardPct: { fontSize: 13, fontWeight: '700' },
  cardMeta: { fontSize: 12, color: colors.textSecondary },
  cardNext: { fontSize: 12, color: colors.ink },
  add: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addLabel: { fontSize: 15, fontWeight: '600', color: colors.ink },
});
