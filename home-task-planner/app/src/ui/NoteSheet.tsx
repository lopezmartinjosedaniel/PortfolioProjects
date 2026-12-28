import { useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';

import { MAX_NOTE } from '@/db/repo';

import { BottomSheet } from './BottomSheet';
import { Button } from './components';
import { colors, fonts, radius, spacing, heading } from './theme';

type Props = {
  visible: boolean;
  /** Nombre de la tarea, para el título. */
  title: string;
  initial: string | null;
  onSave: (note: string | null) => void;
  onClose: () => void;
};

/** Hoja para escribir la nota de una tarea (0.63): cómo se hace, dónde está el producto. */
export function NoteSheet(props: Props) {
  // La clave reinicia el campo cada vez que se abre.
  return <NoteSheetContent key={`${props.visible}|${props.initial}`} {...props} />;
}

function NoteSheetContent({ visible, title, initial, onSave, onClose }: Props) {
  const [text, setText] = useState(initial ?? '');
  return (
    <BottomSheet visible={visible} onClose={onClose} style={styles.sheet}>
      <Text style={styles.kicker} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        Nota
      </Text>
      <Text style={styles.title}>{title}</Text>
      <TextInput
        accessibilityLabel="Nota de la tarea"
        value={text}
        onChangeText={setText}
        placeholder="Producto, dónde está, cómo se hace…"
        placeholderTextColor={colors.textSecondary}
        multiline
        maxLength={MAX_NOTE}
        style={styles.input}
        autoFocus
      />
      <Text style={styles.count}>
        {text.length} / {MAX_NOTE}
      </Text>
      <Button label="Guardar" onPress={() => onSave(text.trim() ? text : null)} />
      {initial ? (
        <Button label="Quitar la nota" variant="secondary" onPress={() => onSave(null)} />
      ) : (
        <Button label="Cancelar" variant="secondary" onPress={onClose} style={{ borderWidth: 0 }} />
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: spacing.md },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.primary,
  },
  title: { fontSize: heading(22), fontFamily: fonts.heading, color: colors.ink },
  input: {
    minHeight: 96,
    maxHeight: 180,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    fontSize: 16,
    lineHeight: 22,
    color: colors.ink,
    textAlignVertical: 'top',
  },
  count: { fontSize: 12, color: colors.textSecondary, textAlign: 'right', marginTop: -spacing.sm },
});
