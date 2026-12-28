import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { createRoutine, setDefaultReminder } from '@/db/habitsRepo';
import {
  useHousehold,
  useMe,
  useProfileRow,
  useRoutineViews,
  useStrictness,
  useTaskViews,
} from '@/db/hooks';
import { updateTask } from '@/db/repo';
import { suggestReminderTime } from '@/domain/profile';
import { frequencySuggestions, routineSuggestions, STRICTNESS_LABEL } from '@/domain/suggestions';
import { daysLabel, formatTime } from '@/domain/time';
import { useToday } from '@/lib/useToday';
import { Button, Footer, Card, SectionTitle } from '@/ui/components';
import { RecoveryCard } from '@/ui/RecoveryCard';
import { RealFrequencyLink } from '@/ui/RealFrequencyCard';
import { colors, spacing } from '@/ui/theme';

function Check({
  checked,
  onPress,
  title,
  detail,
}: {
  checked: boolean;
  onPress: () => void;
  title: string;
  detail: string;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={onPress}
      style={styles.check}
    >
      <Ionicons
        name={checked ? 'checkbox' : 'square-outline'}
        size={24}
        color={checked ? colors.primary : colors.textSecondary}
      />
      <View style={{ flex: 1 }}>
        <Text style={styles.strong}>{title}</Text>
        <Text style={styles.help}>{detail}</Text>
      </View>
    </Pressable>
  );
}

const freqText = (days: number) => (days === 1 ? 'cada día' : `cada ${days} días`);

/** Sugerencias a partir del formulario (espec. HU2.2): se aplican solo las marcadas. */
export default function Sugerencias() {
  const { inicial } = useLocalSearchParams<{ inicial?: string }>();
  const first = inicial === '1';
  const { household } = useHousehold();
  const me = useMe();
  const today = useToday();
  const { views } = useTaskViews(today);
  const routines = useRoutineViews(today, views);
  const profile = useProfileRow(me?.id ?? null);
  const strictness = useStrictness();
  const [off, setOff] = useState<Set<string>>(new Set());
  if (!household || !me) return null;

  const routine = profile && !profile.deletedAt ? profile : null;
  const freq = frequencySuggestions(
    // Las de días concretos o encadenadas no van por frecuencia.
    views.filter((v) => !v.oneOff && !v.recurrence && !v.afterTaskId),
    strictness,
  );
  const reminder = routine ? suggestReminderTime(routine) : null;
  const showReminder = reminder !== null && reminder !== me.defaultReminderMinutes;
  const newRoutines = routineSuggestions(
    routine,
    views,
    routines.map((r) => r.name),
  );
  const toggle = (key: string) =>
    setOff((s) => {
      const next = new Set(s);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const on = (key: string) => !off.has(key);
  const nothing = freq.length === 0 && !showReminder && newRoutines.length === 0;

  const apply = () => {
    const now = new Date();
    for (const f of freq) {
      if (on(`f:${f.taskId}`)) updateTask(db, f.taskId, { frequencyDays: f.to }, now);
    }
    if (showReminder && on('reminder')) setDefaultReminder(db, me.id, reminder, now);
    for (const r of newRoutines) {
      if (on(`r:${r.name}`)) createRoutine(db, household.id, { ...r, ownerMemberId: me.id }, now);
    }
    if (first && !router.canGoBack()) router.replace('/');
    else router.back();
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.content}>
        <RealFrequencyLink version={views} />
        {nothing ? (
          <Card>
            <Text style={styles.body}>
              No hay nada que sugerir: tus tareas ya encajan con lo que has contado.
            </Text>
          </Card>
        ) : (
          <Text style={styles.body}>
            Marca lo que quieres aplicar. Todo se puede cambiar después.
          </Text>
        )}

        {showReminder && (
          <>
            <SectionTitle>Avisos</SectionTitle>
            <Card>
              <Check
                checked={on('reminder')}
                onPress={() => toggle('reminder')}
                title={`Avisarme a las ${formatTime(reminder)}`}
                detail={
                  routine?.awayMask
                    ? 'Al volver a casa. Los avisos nunca llegan mientras duermes o estás fuera.'
                    : 'Una hora después de levantarte.'
                }
              />
            </Card>
          </>
        )}

        {newRoutines.length > 0 && (
          <>
            <SectionTitle>Rutinas</SectionTitle>
            <Card style={{ gap: spacing.md }}>
              {newRoutines.map((r) => (
                <Check
                  key={r.name}
                  checked={on(`r:${r.name}`)}
                  onPress={() => toggle(`r:${r.name}`)}
                  title={`${r.name} · ${formatTime(r.timeMinutes)}`}
                  detail={`${daysLabel(r.daysMask)}: ${r.taskIds
                    .map((id) => views.find((v) => v.id === id)?.title)
                    .filter(Boolean)
                    .join(', ')}`}
                />
              ))}
            </Card>
          </>
        )}

        {freq.length > 0 && (
          <>
            <SectionTitle>
              Frecuencias · hogar {STRICTNESS_LABEL[strictness].toLowerCase()}
            </SectionTitle>
            <Card style={{ gap: spacing.md }}>
              {freq.map((f) => (
                <Check
                  key={f.taskId}
                  checked={on(`f:${f.taskId}`)}
                  onPress={() => toggle(`f:${f.taskId}`)}
                  title={f.title}
                  detail={`De ${freqText(f.from)} a ${freqText(f.to)}`}
                />
              ))}
            </Card>
          </>
        )}

        <SectionTitle>Por si cambias de móvil</SectionTitle>
        <RecoveryCard />
      </ScrollView>
      <Footer>
        <Button label={nothing ? 'Hecho' : 'Aplicar lo marcado'} onPress={apply} />
        {first && !nothing && (
          <Button
            label="Ahora no"
            variant="secondary"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          />
        )}
      </Footer>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 40 },
  body: { fontSize: 15, lineHeight: 21, color: colors.ink },
  help: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  strong: { fontSize: 15, fontWeight: '700', color: colors.ink },
  check: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start', minHeight: 44 },
});
