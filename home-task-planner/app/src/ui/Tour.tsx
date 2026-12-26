import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { padRect, type Rect, type TourStep } from '@/domain/tour';

import { Button } from './components';
import { Mascot } from './Mascot';
import { colors, fonts, radius, spacing, heading } from './theme';

const DIM = 'rgba(0,0,0,0.6)';
/** Alto que necesita el bocadillo, más o menos. */
const BUBBLE_MIN = 260;

export function bubblePlace(rect: Rect, height: number): { top: number } | { bottom: number } {
  const above = rect.y;
  const below = height - rect.y - rect.height;
  if (Math.max(above, below) < BUBBLE_MIN) return { bottom: spacing.xl };
  return below >= above
    ? { top: rect.y + rect.height + spacing.md }
    : { bottom: height - rect.y + spacing.md };
}
const PAD = 6;

/**
 * Tutorial guiado del primer acceso (espec. HU14.4): oscurece la pantalla salvo lo que
 * explica cada paso, y Hogarín lo cuenta en un bocadillo. `prepare` abre la pantalla del paso
 * y mide lo que se resalta (0.43); mientras, el bocadillo espera.
 */
export function Tour({
  visible,
  steps,
  mascot,
  prepare,
  onFinish,
  finalAction,
}: {
  visible: boolean;
  steps: TourStep[];
  mascot: boolean;
  /** Abre la pantalla del paso y mide lo que resalta (null: nada). */
  prepare: (step: TourStep) => Promise<Rect | null>;
  /** `skipped`: lo ha cerrado antes del final. */
  onFinish: (how: 'done' | 'skipped') => void;
  /** Botón extra en el último paso (p. ej. «Dinos tus horarios»). */
  finalAction?: { label: string; onPress: () => void };
}) {
  const screen = useWindowDimensions();
  // Se recuerda el paso por su clave: si la lista cambia (llegan las tareas), no se pierde.
  const [key, setKey] = useState<string | null>(null);
  const [hole, setHole] = useState<{ key: string; rect: Rect | null } | null>(null);
  const index = Math.max(
    0,
    steps.findIndex((s) => s.key === key),
  );
  const step = steps[index];
  const last = index === steps.length - 1;

  useEffect(() => {
    if (!visible || !step) return;
    let alive = true;
    const stepKey = step.key;
    prepare(step)
      .then((rect) => alive && setHole({ key: stepKey, rect }))
      .catch(() => alive && setHole({ key: stepKey, rect: null }));
    return () => {
      alive = false;
    };
    // `prepare` cambia en cada render; basta con preparar al cambiar de paso.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, step?.key]);

  if (!step) return null;
  // Hasta que la pantalla del paso está lista no se enseña el bocadillo (no salta de sitio).
  const ready = hole?.key === step.key;
  const rect = step.target && ready && hole.rect ? padRect(hole.rect, PAD, screen) : null;
  const next = () => {
    if (last) onFinish('done');
    else setKey(steps[index + 1].key);
  };

  const bubble = (
    <View
      style={styles.bubble}
      accessibilityViewIsModal
      accessibilityLiveRegion="polite"
      testID="tour-bubble"
    >
      <View style={styles.bubbleRow}>
        {mascot && <Mascot expression={step.expression} size={64} />}
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Text accessibilityRole="header" style={styles.title}>
            {step.title}
          </Text>
          <Text style={styles.body}>{step.body}</Text>
        </View>
      </View>
      <View style={styles.actions}>
        {!last ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => onFinish('skipped')}
            hitSlop={8}
            style={styles.skip}
          >
            <Text style={styles.skipText}>Ya lo sé</Text>
          </Pressable>
        ) : (
          <View />
        )}
        <Text style={styles.count}>
          {index + 1} de {steps.length}
        </Text>
      </View>
      <View style={{ gap: spacing.sm }}>
        {last && finalAction && (
          <Button
            label={finalAction.label}
            variant="secondary"
            onPress={() => {
              onFinish('done');
              finalAction.onPress();
            }}
          />
        )}
        <Button label={last ? 'Empezar' : 'Siguiente'} onPress={next} />
      </View>
    </View>
  );

  // Bocadillo en el lado con más sitio, para no taparlo. Si lo resaltado ocupa casi toda la
  // pantalla, va abajo, encima (mejor tapar un poco que quedarse fuera).
  const place = rect ? bubblePlace(rect, screen.height) : null;

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={() => onFinish('skipped')}
    >
      {!ready ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: DIM }]} testID="tour-wait" />
      ) : rect ? (
        <>
          <View style={[styles.dim, { left: 0, right: 0, top: 0, height: rect.y }]} />
          <View style={[styles.dim, { left: 0, right: 0, top: rect.y + rect.height, bottom: 0 }]} />
          <View
            style={[styles.dim, { left: 0, width: rect.x, top: rect.y, height: rect.height }]}
          />
          <View
            style={[
              styles.dim,
              { left: rect.x + rect.width, right: 0, top: rect.y, height: rect.height },
            ]}
          />
          <View
            pointerEvents="none"
            testID="tour-hole"
            style={[
              styles.hole,
              { left: rect.x, top: rect.y, width: rect.width, height: rect.height },
            ]}
          />
          <View style={[styles.placed, place]}>{bubble}</View>
        </>
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: DIM }]}>
          {bubble}
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  dim: { position: 'absolute', backgroundColor: DIM },
  hole: {
    position: 'absolute',
    borderRadius: radius.md,
    borderWidth: 3,
    borderColor: colors.primary,
  },
  center: { justifyContent: 'center', padding: spacing.lg },
  placed: { position: 'absolute', left: spacing.lg, right: spacing.lg },
  bubble: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
    elevation: 6,
  },
  bubbleRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  title: { fontSize: heading(18), fontFamily: fonts.heading, color: colors.ink },
  body: { fontSize: 15, lineHeight: 21, color: colors.ink },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  skip: { minHeight: 32, justifyContent: 'center' },
  skipText: { fontSize: 15, fontWeight: '700', color: colors.primary },
  count: { fontSize: 13, color: colors.textSecondary },
});
