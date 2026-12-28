import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useRooms, useTaskViews } from '@/db/hooks';
import { applyRhythm, planRhythm } from '@/db/rhythm';
import { RHYTHM_STEPS, weeklyMinutesSaved, type RhythmStep } from '@/domain/rhythm';
import { useToday } from '@/lib/useToday';
import { Button, Chip, EmptyState } from '@/ui/components';
import { ListGroup, ListRow } from '@/ui/ListGroup';
import { OptionSheet } from '@/ui/OptionSheet';
import { colors, spacing } from '@/ui/theme';
import { showUndo } from '@/ui/undoToast';

/**
 * Bajar el ritmo (0.95, QD4): todas las tareas de la casa o de una habitación pasan a hacerse
 * menos a menudo, de una vez; se ve el cambio antes y se puede deshacer.
 */
export default function Ritmo() {
  const today = useToday();
  const rooms = useRooms();
  const { views } = useTaskViews(today);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [step, setStep] = useState<RhythmStep>(25);
  const [sheet, setSheet] = useState(false);
  const changes = useMemo(() => planRhythm(db, roomId, step), [roomId, step, views]);
  // Los minutos, de la vista (en las de toda la casa, el total).
  const saved = weeklyMinutesSaved(
    changes,
    views.map((v) => ({
      id: v.id,
      title: v.title,
      roomId: v.roomId,
      wholeHouse: false,
      frequencyDays: v.frequencyDays,
      estMinutes: v.estMinutes,
      oneOff: v.oneOff,
      recurrence: null,
      afterTaskId: null,
    })),
  );
  const where = roomId ? (rooms.find((r) => r.id === roomId)?.name ?? '') : 'Toda la casa';

  const apply = () => {
    const undo = applyRhythm(db, changes, new Date());
    const n = changes.length;
    showUndo(n === 1 ? 'Ritmo bajado en 1 tarea' : `Ritmo bajado en ${n} tareas`, undo);
    router.back();
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.help}>
        Las tareas pasan a hacerse menos a menudo. Las diarias, las de días concretos, las
        encadenadas y las de una sola vez no cambian.
      </Text>
      <ListGroup>
        <ListRow label="Dónde" value={where} onPress={() => setSheet(true)} />
      </ListGroup>
      <View style={styles.chips}>
        {RHYTHM_STEPS.map((s) => (
          <Chip
            key={s.value}
            label={s.label}
            selected={step === s.value}
            onPress={() => setStep(s.value)}
          />
        ))}
      </View>
      {changes.length === 0 ? (
        <EmptyState
          title="Nada que cambiar"
          body="Aquí solo hay tareas diarias, de días concretos, encadenadas o de una vez."
        />
      ) : (
        <>
          <ListGroup title={`Así queda (${changes.length})`}>
            {changes.slice(0, 60).map((c) => (
              <ListRow
                key={c.id}
                label={c.title}
                value={`cada ${c.from} → ${c.to} días`}
                onPress={() => router.push({ pathname: '/tarea/[id]', params: { id: c.id } })}
              />
            ))}
          </ListGroup>
          {saved > 0 && (
            <Text style={styles.saved}>Unos {saved} min menos a la semana en el hogar.</Text>
          )}
          <Button
            label={changes.length === 1 ? 'Cambiar 1 tarea' : `Cambiar ${changes.length} tareas`}
            onPress={apply}
          />
        </>
      )}
      <OptionSheet<string>
        visible={sheet}
        title="Dónde"
        options={[
          { value: '', label: 'Toda la casa' },
          ...rooms.map((r) => ({ value: r.id, label: r.name })),
        ]}
        value={roomId ?? ''}
        onPick={(v) => {
          setRoomId(v || null);
          setSheet(false);
        }}
        onClose={() => setSheet(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  help: { fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  saved: { fontSize: 14, fontWeight: '700', color: colors.primary },
});
