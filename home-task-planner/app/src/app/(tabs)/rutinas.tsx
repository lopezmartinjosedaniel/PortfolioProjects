import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { db } from '@/db/client';
import { updateRoutine } from '@/db/habitsRepo';
import { useMascotOn, useRoutineViews, useTaskViews } from '@/db/hooks';
import type { RoutineView } from '@/db/views';
import { daysLabel, formatTime } from '@/domain/time';
import { useToday } from '@/lib/useToday';
import { Button, Card, EmptyState } from '@/ui/components';
import { useTourAnchor } from '@/ui/tourTargets';
import { colors, fonts, radius, spacing } from '@/ui/theme';

function todayText(r: RoutineView): string {
  if (!r.enabled) return 'Desactivada';
  if (!r.activeToday) return 'Hoy no toca';
  if (r.pending.length === 0)
    return r.doneToday.length ? 'Hecha hoy' : 'Hoy no hay tareas pendientes';
  const n = r.pending.length;
  return `Hoy: ${n} ${n === 1 ? 'tarea' : 'tareas'} · ~${r.pendingMinutes} min`;
}

function RoutineCard({ routine }: { routine: RoutineView }) {
  const canStart = routine.enabled && routine.pending.length > 0;
  return (
    <Card style={{ gap: spacing.md }}>
      <View style={styles.head}>
        <View style={styles.time}>
          <Text style={styles.timeText}>
            {routine.timeMinutes === null ? '—' : formatTime(routine.timeMinutes)}
          </Text>
          <Text style={styles.small}>{daysLabel(routine.daysMask)}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Editar ${routine.name}`}
          onPress={() => router.push({ pathname: '/rutina/[id]', params: { id: routine.id } })}
          style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}
        >
          <Text style={styles.name}>{routine.name}</Text>
          <Text style={styles.small}>
            {routine.ownerMemberId === null ? 'Hogar' : 'Tuya'} · {routine.tasks.length}{' '}
            {routine.tasks.length === 1 ? 'tarea' : 'tareas'}
          </Text>
        </Pressable>
        <Switch
          accessibilityLabel={`Activar ${routine.name}`}
          value={routine.enabled}
          onValueChange={(enabled) => updateRoutine(db, routine.id, { enabled }, new Date())}
          trackColor={{ true: colors.primary, false: colors.border }}
          thumbColor={colors.surface}
        />
      </View>

      {routine.enabled && routine.activeToday && routine.pending.length > 0 && (
        <View style={{ gap: spacing.xs }}>
          {routine.pending.map((t, i) => (
            <View key={t.id} style={styles.step}>
              <Text style={styles.stepNum}>{i + 1}</Text>
              <Text style={styles.stepTitle} numberOfLines={1}>
                {t.title}
              </Text>
              <Text style={styles.small}>~{t.estMinutes} min</Text>
            </View>
          ))}
        </View>
      )}
      {routine.enabled && routine.activeToday && routine.notToday.length > 0 && (
        <Text style={styles.small}>
          Hoy no toca: {routine.notToday.map((t) => t.title).join(', ')}
        </Text>
      )}

      <View style={styles.foot}>
        <Text style={[styles.status, canStart && { color: colors.primaryDark }]}>
          {todayText(routine)}
        </Text>
        {canStart && (
          <Button
            label="Empezar"
            onPress={() =>
              router.push({ pathname: '/rutina/recorrer', params: { id: routine.id } })
            }
            style={{ minHeight: 44 }}
          />
        )}
      </View>
    </Card>
  );
}

export default function RutinasScreen() {
  const mascot = useMascotOn();
  const today = useToday();
  const { views } = useTaskViews(today);
  const newAnchor = useTourAnchor('rutinas.new');
  const routines = useRoutineViews(today, views);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View>
          <Text style={styles.subtitle}>Un aviso por rutina, no por tarea</Text>
          <Text accessibilityRole="header" style={styles.title}>
            Rutinas
          </Text>
        </View>

        {routines.length === 0 && (
          <EmptyState
            mascot={mascot ? 'thinking' : null}
            title="Sin rutinas"
            body="Agrupa tareas que haces seguidas, como «Rutina de noche»: un solo aviso y las recorres con el temporizador."
          />
        )}
        {routines.map((r) => (
          <RoutineCard key={r.id} routine={r} />
        ))}

        <Pressable
          ref={newAnchor}
          accessibilityRole="button"
          onPress={() => router.push('/rutina/nueva')}
          style={({ pressed }) => [styles.add, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name="add" size={20} color={colors.ink} />
          <Text style={styles.addLabel}>Nueva rutina</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, paddingBottom: 60, gap: spacing.lg },
  subtitle: { fontSize: 13, color: colors.textSecondary },
  title: { fontSize: 26, lineHeight: 31, fontFamily: fonts.heading, color: colors.ink },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  time: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    minWidth: 72,
  },
  timeText: { fontSize: 18, fontWeight: '700', color: colors.primaryDark },
  name: { fontSize: 17, fontWeight: '700', color: colors.ink },
  small: { fontSize: 12, color: colors.textSecondary },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 28 },
  stepNum: { width: 18, fontSize: 13, fontWeight: '700', color: colors.primary },
  stepTitle: { flex: 1, fontSize: 14, color: colors.ink },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  status: { fontSize: 13, fontWeight: '600', color: colors.textSecondary, flex: 1 },
  add: {
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  addLabel: { fontSize: 14, fontWeight: '600', color: colors.ink },
});
