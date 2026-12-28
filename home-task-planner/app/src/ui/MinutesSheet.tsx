import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from './components';
import { BottomSheet } from './BottomSheet';
import { colors, fonts, radius, spacing, heading } from './theme';

type Props = {
  /** Visible si hay título. */
  title: string | null;
  kicker?: string;
  initial: number;
  saveLabel?: string;
  /** Texto bajo los minutos (p. ej. qué cambia al guardar). */
  help?: string;
  /** Botón más, entre «Guardar» y «Cancelar» (p. ej. «Que se calcule sola»). */
  extra?: { label: string; onPress: () => void } | null;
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
  help,
  extra,
  onSave,
  onClose,
}: Props) {
  const [text, setText] = useState(String(initial));
  const value = Number.parseInt(text, 10);
  const valid = Number.isFinite(value) && value >= 1 && value <= 1440;
  const step = (delta: number) => setText(String(clamp((valid ? value : initial) + delta)));

  return (
    <BottomSheet visible={title !== null} onClose={onClose} style={styles.sheet}>
      <Text style={styles.kicker} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        {kicker}
      </Text>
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
      {help ? <Text style={styles.help}>{help}</Text> : null}
      <Button label={saveLabel} disabled={!valid} onPress={() => valid && onSave(value)} />
      {extra ? (
        <Button
          label={extra.label}
          variant="secondary"
          onPress={extra.onPress}
          style={{ borderWidth: 0 }}
        />
      ) : null}
      <Button label="Cancelar" variant="secondary" onPress={onClose} style={{ borderWidth: 0 }} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: {
    gap: spacing.md,
  },
  help: { fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.primary,
  },
  title: {
    fontSize: heading(22),
    fontFamily: fonts.heading,
    color: colors.ink,
    marginBottom: spacing.xs,
  },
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
