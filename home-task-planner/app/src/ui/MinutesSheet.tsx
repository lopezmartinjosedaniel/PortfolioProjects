import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from './components';
import { colors, radius, spacing } from './theme';

type Props = {
  /** Visible si hay título. */
  title: string | null;
  kicker?: string;
  initial: number;
  saveLabel?: string;
  onSave: (minutes: number) => void;
  onClose: () => void;
};

const clamp = (n: number) => Math.min(1440, Math.max(1, Math.round(n)));

/** Hoja para confirmar o escribir los minutos que llevó una tarea. */
export function MinutesSheet(props: Props) {
  // La clave reinicia el campo cada vez que se abre con otra tarea u otro valor.
  return <MinutesSheetContent key={`${props.title}|${props.initial}`} {...props} />;
}

function MinutesSheetContent({
  title,
  kicker = 'Tiempo',
  initial,
  saveLabel = 'Guardar',
  onSave,
  onClose,
}: Props) {
  const [text, setText] = useState(String(initial));
  const value = Number.parseInt(text, 10);
  const valid = Number.isFinite(value) && value >= 1 && value <= 1440;
  const step = (delta: number) => setText(String(clamp((valid ? value : initial) + delta)));

  return (
    <Modal visible={title !== null} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Cerrar" />
      <View style={styles.sheet}>
        <Text style={styles.kicker}>{kicker}</Text>
        <Text style={styles.title}>{title}</Text>
        <View style={styles.row}>
          {[-5, -1].map((d) => (
            <Pressable
              key={d}
              accessibilityRole="button"
              accessibilityLabel={`${d} minutos`}
              onPress={() => step(d)}
              style={styles.step}
            >
              <Text style={styles.stepLabel}>{d}</Text>
            </Pressable>
          ))}
          <View style={styles.field}>
            <TextInput
              accessibilityLabel="Minutos"
              value={text}
              onChangeText={(t) => setText(t.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              style={styles.input}
              maxLength={4}
            />
            <Text style={styles.unit}>min</Text>
          </View>
          {[1, 5].map((d) => (
            <Pressable
              key={d}
              accessibilityRole="button"
              accessibilityLabel={`+${d} minutos`}
              onPress={() => step(d)}
              style={styles.step}
            >
              <Text style={styles.stepLabel}>+{d}</Text>
            </Pressable>
          ))}
        </View>
        <Button label={saveLabel} disabled={!valid} onPress={() => valid && onSave(value)} />
        <Button label="Cancelar" variant="secondary" onPress={onClose} style={{ borderWidth: 0 }} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(28, 35, 33, 0.45)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.primary,
  },
  title: { fontSize: 22, fontWeight: '700', color: colors.ink, marginBottom: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  step: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.track,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLabel: { fontSize: 15, fontWeight: '700', color: colors.ink },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    height: 56,
    gap: spacing.xs,
  },
  input: { fontSize: 26, fontWeight: '700', color: colors.ink, minWidth: 48, textAlign: 'right' },
  unit: { fontSize: 15, color: colors.textSecondary },
});
