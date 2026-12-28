import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useMascotOn, useRoutineViews, useTaskViews } from '@/db/hooks';
import type { RoutineView } from '@/db/views';
import { daysLabel, formatTime } from '@/domain/time';
import { useToday } from '@/lib/useToday';
import { EmptyState } from '@/ui/components';
import { routineRow } from '@/domain/routineRow';
import { Enter, useScreenStart } from '@/ui/Enter';
import { useTourAnchor } from '@/ui/tourTargets';
import { colors, fonts, radius, spacing, heading, fitLines } from '@/ui/theme';

function RoutineRow({ routine, first }: { routine: RoutineView; first: boolean }) {
  const row = routineRow({
    enabled: routine.enabled,
    activeToday: routine.activeToday,
    pendingCount: routine.pending.length,
    doneCount: routine.doneToday.length,
    taskCount: routine.tasks.length,
    pendingMinutes: routine.pendingMinutes,
    time: routine.timeMinutes === null ? null : formatTime(routine.timeMinutes),
    days: daysLabel(routine.daysMask),
  });
  return (
    <View style={[styles.row, !first && styles.divider]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${routine.name}, ${row.meta}. Editar`}
        onPress={() => router.push({ pathname: '/rutina/[id]', params: { id: routine.id } })}
        style={({ pressed }) => [styles.rowMain, pressed && { opacity: 0.7 }]}
      >
        <Text
          style={[styles.name, !routine.enabled && { color: colors.textSecondary }]}
          numberOfLines={fitLines(1)}
        >
          {routine.name}
        </Text>
        <Text style={styles.small} numberOfLines={fitLines(1)}>
          {row.meta}
        </Text>
        {row.today && (
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.round(row.progress * 100)}%` }]} />
          </View>
        )}
      </Pressable>
      {row.cta ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${row.cta} ${routine.name}`}
          onPress={() => router.push({ pathname: '/rutina/recorrer', params: { id: routine.id } })}
          style={({ pressed }) => [styles.cta, pressed && { opacity: 0.8 }]}
        >
          <Ionicons name="play" size={12} color={colors.onAccent} />
          <Text style={styles.ctaText}>{row.cta}</Text>
        </Pressable>
      ) : (
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
      )}
    </View>
  );
}

function Group({
  title,
  routines,
  since,
  offset = 0,
}: {
  title: string;
  routines: RoutineView[];
  since: number;
  /** Filas que van antes (para la entrada escalonada). */
  offset?: number;
}) {
  if (routines.length === 0) return null;
  return (
    <>
      <Text style={styles.kicker} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        {title}
      </Text>
      <View style={styles.list}>
        {routines.map((r, i) => (
          <Enter key={r.id} index={offset + i} since={since}>
            <RoutineRow routine={r} first={i === 0} />
          </Enter>
        ))}
      </View>
    </>
  );
}

export default function RutinasScreen() {
  const mascot = useMascotOn();
  const today = useToday();
  const { views } = useTaskViews(today);
  const newAnchor = useTourAnchor('rutinas.new');
  const routines = useRoutineViews(today, views);
  const isToday = (r: RoutineView) =>
    r.enabled && r.activeToday && r.pending.length + r.doneToday.length > 0;
  const todayList = routines.filter(isToday);
  const other = routines.filter((r) => !isToday(r));
  const since = useScreenStart();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.subtitle}>Un aviso por rutina, no por tarea</Text>
            <Text
              accessibilityRole="header"
              style={styles.title}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              Rutinas
            </Text>
          </View>
          <Pressable
            ref={newAnchor}
            accessibilityRole="button"
            accessibilityLabel="Nueva rutina"
            onPress={() => router.push('/rutina/nueva')}
            hitSlop={8}
            style={styles.newBtn}
          >
            <Text style={styles.newText}>+ Nueva</Text>
          </Pressable>
        </View>

        {routines.length === 0 && (
          <EmptyState
            mascot={mascot ? 'thinking' : null}
            title="Sin rutinas"
            body="Agrupa tareas que haces seguidas, como «Rutina de noche»: un solo aviso y las recorres con el temporizador."
          />
        )}
        <Group title="Hoy" routines={todayList} since={since} />
        <Group
          title={todayList.length > 0 ? 'Otros días' : 'Tus rutinas'}
          routines={other}
          since={since}
          offset={todayList.length}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 60, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  subtitle: { fontSize: 12, color: colors.textSecondary },
  title: {
    fontSize: heading(26),
    lineHeight: heading(31),
    fontFamily: fonts.heading,
    color: colors.ink,
  },
  newBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.xs },
  newText: { fontSize: 15, fontWeight: '700', color: colors.primary },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  list: { backgroundColor: colors.surface, borderRadius: radius.xl, overflow: 'hidden' },
  row: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: spacing.lg,
    paddingRight: spacing.md,
  },
  divider: { borderTopWidth: 1, borderTopColor: colors.divider },
  rowMain: {
    flex: 1,
    minHeight: 60,
    justifyContent: 'center',
    gap: 2,
    paddingVertical: spacing.sm,
  },
  name: { fontSize: 15, fontWeight: '600', color: colors.ink },
  small: { fontSize: 12, color: colors.textSecondary },
  track: { height: 3, borderRadius: 2, backgroundColor: colors.track, marginTop: 4 },
  fill: { height: 3, borderRadius: 2, backgroundColor: colors.primary },
  cta: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: colors.primary,
  },
  ctaText: { fontSize: 14, fontWeight: '700', color: colors.onAccent },
});
