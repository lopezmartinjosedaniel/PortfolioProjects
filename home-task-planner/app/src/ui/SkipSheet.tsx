import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SKIP_NOTE_MAX, SKIP_REASONS, type SkipReason } from '@/domain/skips';

import { BottomSheet } from './BottomSheet';
import { Button, TextField } from './components';
import { colors, fonts, radius, spacing, heading } from './theme';

/**
 * «Eliminar tarea» de Hoy (0.44): se elige el motivo (y, con «Otra», una línea opcional). La
 * tarea no cuenta como hecha y vuelve en su siguiente vez. El padre la reinicia con `key`.
 */
export function SkipSheet({
  title,
  onPick,
  onClose,
}: {
  /** Tarea que se quita; null: cerrada. */
  title: string | null;
  onPick: (reason: SkipReason, note: string | null) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState<SkipReason | null>(null);
  const [note, setNote] = useState('');
  return (
    <BottomSheet visible={title !== null} onClose={onClose} style={styles.sheet}>
      <Text style={styles.kicker} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        Eliminar tarea
      </Text>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.help}>
        Se quita de hoy sin contar como hecha y vuelve en su siguiente vez. ¿Por qué?
      </Text>
      <View accessibilityRole="radiogroup" style={{ gap: spacing.xs }}>
        {SKIP_REASONS.map((o) => {
          const selected = o.id === reason;
          return (
            <Pressable
              key={o.id}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={o.label}
              onPress={() => setReason(o.id)}
              style={[styles.option, selected && styles.optionOn]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, selected && { color: colors.primaryDark }]}>
                  {o.label}
                </Text>
                <Text style={styles.hint}>{o.hint}</Text>
              </View>
              {selected && <Ionicons name="checkmark" size={22} color={colors.primaryDark} />}
            </Pressable>
          );
        })}
      </View>
      {reason === 'other' && (
        <TextField
          label="Motivo (opcional)"
          value={note}
          onChangeText={(v) => setNote(v.slice(0, SKIP_NOTE_MAX))}
          placeholder="P. ej. «Está en obras»"
        />
      )}
      <Button
        label="Eliminar de hoy"
        disabled={!reason}
        onPress={() => reason && onPick(reason, reason === 'other' ? note.trim() || null : null)}
      />
      <Button label="Cancelar" variant="secondary" onPress={onClose} style={{ borderWidth: 0 }} />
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
  help: { fontSize: 14, lineHeight: 20, color: colors.inkMuted },
  option: {
    minHeight: 52,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  label: { fontSize: 16, fontWeight: '600', color: colors.ink },
  hint: { fontSize: 13, color: colors.textSecondary },
});
