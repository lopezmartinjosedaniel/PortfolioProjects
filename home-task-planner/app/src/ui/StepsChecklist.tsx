import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useMascotOn, useTaskSteps } from '@/db/hooks';
import { checkStep, clearSteps } from '@/db/steps';
import { stepProgress } from '@/domain/steps';
import { hapticTick } from '@/lib/haptics';

import { justFinished, squashScale, Tick } from './check';
import { Button, Card, FieldLabel, ProgressBar } from './components';
import { Mascot } from './Mascot';
import { reduceMotion, spring, timing } from './motion';
import { colors, radius, spacing } from './theme';

/**
 * Los pasos de una tarea para ir marcándolos (HU4.6). La marca se sincroniza: si otra persona
 * va por la mitad, se ve. Al completar la tarea se desmarcan. No se muestra si no tiene pasos.
 * Desde la 0.76 (lienzo 14.3) cada cuadro se aplasta y rebota con el ✓ dibujado, como al marcar
 * una tarea, y al acabar el último Hogarín guiña y propone marcar la tarea (`onFinish`).
 */
export function StepsChecklist({
  taskId,
  onFinish,
}: {
  taskId: string;
  /** Marcar la tarea como hecha; sin ella (ya hecha), solo el aviso. */
  onFinish?: () => void;
}) {
  const steps = useTaskSteps(taskId);
  const mascot = useMascotOn();
  const p = stepProgress(steps);
  const all = p.total > 0 && p.done === p.total;
  // El último recuento visto (sin contar mientras cargan los pasos), para notar el último paso.
  const [prev, setPrev] = useState<number | null>(null);
  const [prompt, setPrompt] = useState(false);
  if (p.total > 0 && prev !== p.done) {
    setPrev(p.done);
    setPrompt(justFinished(prev, p.done, p.total) || (prompt && all));
  }
  if (steps.length === 0) return null;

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
            <StepBox checked={checked} />
            <Text style={[styles.title, checked && styles.titleDone]}>{s.title}</Text>
          </Pressable>
        );
      })}
      {all && prompt && onFinish ? (
        <FinishPrompt mascot={mascot} onFinish={onFinish} />
      ) : (
        all && (
          <Text style={styles.hint}>¡Todo hecho! Marca la tarea como hecha para terminar.</Text>
        )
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

function StepBox({ checked }: { checked: boolean }) {
  const [squash] = useState(() => new Animated.Value(1));
  const [draw] = useState(() => new Animated.Value(checked ? 1 : 0));
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!checked) {
      draw.setValue(0);
      return;
    }
    squash.setValue(0);
    draw.setValue(reduceMotion() ? 1 : 0);
    const run = Animated.parallel([
      timing(squash, {
        toValue: 1,
        duration: 450,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      timing(draw, { toValue: 1, duration: 260, delay: 100, useNativeDriver: false }),
    ]);
    run.start();
    return () => run.stop();
  }, [checked, squash, draw]);
  const { scaleX, scaleY } = squashScale(squash);
  return (
    <Animated.View
      style={[
        styles.box,
        checked ? styles.boxOn : styles.boxOff,
        { transform: [{ scaleX }, { scaleY }] },
      ]}
    >
      {checked && <Tick progress={draw} size={18} />}
    </Animated.View>
  );
}

/** Al acabar el último paso: Hogarín guiña y propone marcar la tarea (0.76). */
function FinishPrompt({ mascot, onFinish }: { mascot: boolean; onFinish: () => void }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    spring(v, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 10 }).start();
  }, [v]);
  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={[
        styles.prompt,
        {
          opacity: v,
          transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }],
        },
      ]}
    >
      <View style={styles.promptHead}>
        {mascot && <Mascot expression="wink" size={44} />}
        <Text style={styles.promptText}>¡Todos los pasos hechos! ¿Marco la tarea como hecha?</Text>
      </View>
      <Button label="Marcar como hecha" onPress={onFinish} />
    </Animated.View>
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
  boxOn: { backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.primaryDark },
  boxOff: { borderWidth: 2, borderColor: colors.control },
  title: { flex: 1, fontSize: 15, color: colors.ink },
  titleDone: { color: colors.textSecondary, textDecorationLine: 'line-through' },
  hint: { fontSize: 13, color: colors.primaryDark, fontWeight: '600' },
  link: { fontSize: 13, color: colors.primaryDark, fontWeight: '600' },
  prompt: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.primaryDark,
    backgroundColor: colors.primarySoft,
  },
  promptHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  promptText: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.ink },
});
