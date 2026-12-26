import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useActiveTimer } from '@/db/hooks';
import type { TaskView } from '@/db/views';
import { elapsedMs, formatClock } from '@/domain/timer';
import { useNow } from '@/lib/useNow';

import { colors, radius, spacing, fitLines } from './theme';

/** Franja con el temporizador en marcha; abre la pantalla del temporizador. */
export function TimerBanner({ views }: { views: TaskView[] }) {
  const timer = useActiveTimer();
  const running = timer !== null && timer.pausedAt === null;
  const now = useNow();
  if (!timer) return null;
  const title = views.find((v) => v.id === timer.taskId)?.title ?? 'Tarea';
  const clock = formatClock(elapsedMs(timer, now));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Temporizador ${running ? 'en marcha' : 'en pausa'}: ${title}, ${clock}`}
      onPress={() => router.push('/temporizador')}
      style={({ pressed }) => [styles.banner, pressed && { opacity: 0.85 }]}
    >
      <Ionicons name={running ? 'stopwatch' : 'pause'} size={22} color={colors.surface} />
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>{running ? 'Cronometrando' : 'En pausa'}</Text>
        <Text style={styles.title} numberOfLines={fitLines(1)}>
          {title}
        </Text>
      </View>
      <Text style={styles.clock}>{clock}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.ink,
    borderRadius: radius.lg,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  label: { fontSize: 12, color: colors.onInkMuted },
  title: { fontSize: 15, fontWeight: '700', color: colors.surface },
  clock: { fontSize: 22, fontWeight: '700', color: colors.surface, fontVariant: ['tabular-nums'] },
});
