import { StyleSheet, Text, TextInput, View } from 'react-native';

import { MAX_STEP_LENGTH, MAX_STEPS, type StepDraft } from '@/domain/steps';

import { FieldLabel, IconButton } from './components';
import { colors, radius, spacing } from './theme';

/** Pasos de una tarea en el formulario (HU4.6): escribir, cambiar de orden y quitar. */
export function StepsEditor({
  steps,
  onChange,
  text,
  onText,
}: {
  steps: StepDraft[];
  onChange: (steps: StepDraft[]) => void;
  /** Lo escrito en «Nuevo paso» y aún sin añadir (el formulario lo añade al guardar). */
  text: string;
  onText: (text: string) => void;
}) {
  const full = steps.length >= MAX_STEPS;
  const add = () => {
    const title = text.trim();
    if (!title || full) return;
    onChange([...steps, { id: null, title }]);
    onText('');
  };
  const set = (i: number, title: string) =>
    onChange(steps.map((s, j) => (j === i ? { ...s, title } : s)));
  const move = (i: number) => {
    const next = [...steps];
    [next[i - 1], next[i]] = [next[i], next[i - 1]];
    onChange(next);
  };

  return (
    <View style={{ gap: spacing.sm }}>
      <FieldLabel>Pasos (opcional)</FieldLabel>
      {steps.map((s, i) => (
        // Los pasos nuevos aún no tienen id: el índice basta, porque se reordenan enteros.
        <View key={s.id ?? `nuevo-${i}`} style={styles.row}>
          <Text style={styles.number}>{i + 1}.</Text>
          <TextInput
            accessibilityLabel={`Paso ${i + 1}`}
            value={s.title}
            onChangeText={(t) => set(i, t)}
            maxLength={MAX_STEP_LENGTH}
            style={[styles.input, { flex: 1 }]}
          />
          {i > 0 && (
            <IconButton icon="arrow-up" label={`Subir el paso ${i + 1}`} onPress={() => move(i)} />
          )}
          <IconButton
            icon="close"
            label={`Quitar el paso ${i + 1}`}
            onPress={() => onChange(steps.filter((_, j) => j !== i))}
          />
        </View>
      ))}
      {!full && (
        <View style={styles.row}>
          <TextInput
            accessibilityLabel="Nuevo paso"
            value={text}
            onChangeText={onText}
            onSubmitEditing={add}
            submitBehavior="submit"
            returnKeyType="done"
            maxLength={MAX_STEP_LENGTH}
            placeholder={steps.length === 0 ? 'Por ejemplo: «Limpiar el espejo»' : 'Otro paso'}
            placeholderTextColor={colors.textSecondary}
            style={[styles.input, { flex: 1 }]}
          />
          <IconButton
            icon="add"
            label="Añadir paso"
            onPress={add}
            color={colors.onAccent}
            background={colors.primary}
          />
        </View>
      )}
      <Text style={styles.hint}>
        {full
          ? `Como mucho ${MAX_STEPS} pasos.`
          : 'Se marcan mientras haces la tarea (en su detalle o con el cronómetro) y se desmarcan solos al terminarla.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  number: { width: 22, fontSize: 14, color: colors.textSecondary, textAlign: 'right' },
  input: {
    minHeight: 46,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    fontSize: 15,
    color: colors.ink,
  },
  hint: { fontSize: 12, color: colors.textSecondary },
});
