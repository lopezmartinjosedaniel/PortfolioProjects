import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useTaskSteps } from '@/db/hooks';
import { checkStep, clearSteps } from '@/db/steps';
import { stepProgress } from '@/domain/steps';
import { hapticTick } from '@/lib/haptics';

import { Card, FieldLabel, ProgressBar } from './components';
import { colors, spacing } from './theme';

/**
 * Los pasos de una tarea para ir marcándolos (HU4.6). La marca se sincroniza: si otra persona
 * va por la mitad, se ve. Al completar la tarea se desmarcan. No se muestra si no tiene pasos.
 */
export function StepsChecklist({ taskId }: { taskId: string }) {
  const steps = useTaskSteps(taskId);
  if (steps.length === 0) return null;
  const p = stepProgress(steps);
  const all = p.done === p.total;

  return (
    <Card style={{ gap: spacing.sm }}>
      <View style={styles.header}>
        <FieldLabel>Pasos</FieldLabel>
        <Text style={styles.count}>
          {p.done} de {p.total}
        </Text>
      </View>
      <ProgressBar value={p.done / p.total} height={6} />
      {steps.map((s) => {
        const checked = s.checkedAt !== null;
        return (
          <Pressable
            key={s.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked }}
            accessibilityLabel={s.title}
            onPress={() => {
              hapticTick(!checked);
              checkStep(db, s.id, !checked, new Date());
            }}
            style={styles.row}
            hitSlop={4}
          >
            <View style={[styles.box, checked ? styles.boxOn : styles.boxOff]}>
              {checked && <Ionicons name="checkmark" size={16} color={colors.surface} />}
            </View>
            <Text style={[styles.title, checked && styles.titleDone]}>{s.title}</Text>
          </Pressable>
        );
      })}
      {all && (
        <Text style={styles.hint}>¡Todo hecho! Marca la tarea como hecha para terminar.</Text>
      )}
      {p.done > 0 && (
        <Pressable
          accessibilityRole="button"
          onPress={() => clearSteps(db, taskId, new Date())}
          hitSlop={8}
        >
          <Text style={styles.link}>Desmarcar todos</Text>
        </Pressable>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  count: { fontSize: 13, fontWeight: '700', color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 40 },
  box: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.primary },
  boxOff: { borderWidth: 2, borderColor: colors.control },
  title: { flex: 1, fontSize: 15, color: colors.ink },
  titleDone: { color: colors.textSecondary, textDecorationLine: 'line-through' },
  hint: { fontSize: 13, color: colors.primaryDark, fontWeight: '600' },
  link: { fontSize: 13, color: colors.primaryDark, fontWeight: '600' },
});
