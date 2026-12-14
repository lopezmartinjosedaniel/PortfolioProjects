import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { formatEuros, parseEuros } from '@/domain/expenses';

import { Button, Chip } from './components';
import { colors, radius, spacing } from './theme';

export type Cost = { cents: number; paidBy: string };

type Props = {
  /** Visible si hay título (el de la compra). */
  title: string | null;
  members: { id: string; name: string }[];
  /** Quién pagó, por defecto: quien la marca. */
  payer: string;
  initialCents?: number | null;
  saveLabel?: string;
  onSave: (cost: Cost) => void;
  onClose: () => void;
};

/** Hoja para apuntar lo que costó una compra y quién la pagó (HU6.8). */
export function CostSheet(props: Props) {
  // La clave reinicia el campo cada vez que se abre con otra compra.
  return (
    <CostSheetContent
      key={`${props.title}|${props.payer}|${props.initialCents ?? ''}`}
      {...props}
    />
  );
}

function CostSheetContent({
  title,
  members,
  payer,
  initialCents,
  saveLabel = 'Guardar',
  onSave,
  onClose,
}: Props) {
  const [text, setText] = useState(
    initialCents ? formatEuros(initialCents).replace(/[^\d,]/g, '') : '',
  );
  const [paidBy, setPaidBy] = useState(payer);
  const cents = parseEuros(text);

  return (
    <Modal visible={title !== null} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Cerrar" />
      <View style={styles.sheet}>
        <Text style={styles.kicker}>Coste de la compra</Text>
        <Text style={styles.title}>{title}</Text>
        <View style={styles.field}>
          <TextInput
            accessibilityLabel="Coste en euros"
            value={text}
            onChangeText={(t) => setText(t.replace(/[^0-9.,]/g, ''))}
            keyboardType="decimal-pad"
            placeholder="0,00"
            placeholderTextColor={colors.textSecondary}
            style={styles.input}
            maxLength={9}
            autoFocus
          />
          <Text style={styles.unit}>€</Text>
        </View>
        {members.length > 1 && (
          <View style={{ gap: spacing.sm }}>
            <Text style={styles.label}>¿Quién pagó?</Text>
            <View style={styles.chips}>
              {members.map((m) => (
                <Chip
                  key={m.id}
                  label={m.name}
                  selected={paidBy === m.id}
                  onPress={() => setPaidBy(m.id)}
                />
              ))}
            </View>
          </View>
        )}
        <Text style={styles.hint}>
          Cuenta para el saldo del mes: el gasto se reparte a partes iguales en el hogar.
        </Text>
        <Button
          label={cents ? `${saveLabel} · ${formatEuros(cents)}` : saveLabel}
          disabled={cents === null}
          onPress={() => cents !== null && onSave({ cents, paidBy })}
        />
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
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    height: 64,
    gap: spacing.xs,
  },
  input: { fontSize: 30, fontWeight: '700', color: colors.ink, minWidth: 96, textAlign: 'right' },
  unit: { fontSize: 22, color: colors.textSecondary },
  label: { fontSize: 13, fontWeight: '600', color: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  hint: { fontSize: 12, color: colors.textSecondary },
});
