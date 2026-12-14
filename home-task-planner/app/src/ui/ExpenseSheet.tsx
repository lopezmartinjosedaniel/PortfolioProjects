import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import type { ExpenseInput } from '@/db/expenses';
import { addDays, formatRelativeDay, type ISODate } from '@/domain/dates';
import { formatEuros, parseEuros } from '@/domain/expenses';

import { Button, Chip, TextField } from './components';
import { pickDate } from './pickDate';
import { colors, radius, spacing } from './theme';

export type ExpenseDraft = {
  /** Null para uno nuevo. */
  id: string | null;
  /** 'transfer': pago de una persona a otra para saldar. */
  kind: 'expense' | 'transfer';
  concept: string;
  cents: number | null;
  paidBy: string;
  toMemberId: string | null;
  spentOn: ISODate;
};

type Props = {
  draft: ExpenseDraft | null;
  members: { id: string; name: string }[];
  today: ISODate;
  onSave: (input: ExpenseInput) => void;
  onDelete?: () => void;
  onClose: () => void;
};

/** Apuntar o corregir un gasto del hogar, o un pago entre personas (HU6.9). */
export function ExpenseSheet(props: Props) {
  // La clave reinicia los campos cada vez que se abre con otro gasto.
  const d = props.draft;
  return <ExpenseSheetContent key={d ? `${d.id ?? 'nuevo'}|${d.kind}` : 'cerrada'} {...props} />;
}

function ExpenseSheetContent({ draft, members, today, onSave, onDelete, onClose }: Props) {
  const transfer = draft?.kind === 'transfer';
  const [concept, setConcept] = useState(draft?.concept ?? '');
  const [text, setText] = useState(
    draft?.cents ? formatEuros(draft.cents).replace(/[^\d,]/g, '') : '',
  );
  const [paidBy, setPaidBy] = useState(draft?.paidBy ?? '');
  const [toMemberId, setToMemberId] = useState<string | null>(
    draft?.toMemberId ?? members.find((m) => m.id !== draft?.paidBy)?.id ?? null,
  );
  const [spentOn, setSpentOn] = useState<ISODate>(draft?.spentOn ?? today);
  const cents = parseEuros(text);
  const valid =
    cents !== null &&
    paidBy !== '' &&
    (transfer ? toMemberId !== null && toMemberId !== paidBy : concept.trim().length > 0);
  const yesterday = addDays(today, -1);

  return (
    <Modal visible={draft !== null} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Cerrar" />
      <View style={styles.sheet}>
        <ScrollView contentContainerStyle={{ gap: spacing.md }} keyboardShouldPersistTaps="handled">
          <Text style={styles.kicker}>
            {transfer ? 'Pago entre personas' : draft?.id ? 'Gasto del hogar' : 'Nuevo gasto'}
          </Text>
          {!transfer && (
            <TextField
              label="Concepto"
              value={concept}
              onChangeText={setConcept}
              placeholder="Luz, farmacia, limpieza…"
            />
          )}
          <View style={styles.field}>
            <TextInput
              accessibilityLabel="Importe en euros"
              value={text}
              onChangeText={(t) => setText(t.replace(/[^0-9.,]/g, ''))}
              keyboardType="decimal-pad"
              placeholder="0,00"
              placeholderTextColor={colors.textSecondary}
              style={styles.input}
              maxLength={9}
            />
            <Text style={styles.unit}>€</Text>
          </View>
          <View style={{ gap: spacing.sm }}>
            <Text style={styles.label}>{transfer ? '¿Quién paga?' : '¿Quién pagó?'}</Text>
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
          {transfer && (
            <View style={{ gap: spacing.sm }}>
              <Text style={styles.label}>¿A quién?</Text>
              <View style={styles.chips}>
                {members
                  .filter((m) => m.id !== paidBy)
                  .map((m) => (
                    <Chip
                      key={m.id}
                      label={m.name}
                      selected={toMemberId === m.id}
                      onPress={() => setToMemberId(m.id)}
                    />
                  ))}
              </View>
            </View>
          )}
          <View style={{ gap: spacing.sm }}>
            <Text style={styles.label}>¿Cuándo?</Text>
            <View style={styles.chips}>
              <Chip label="Hoy" selected={spentOn === today} onPress={() => setSpentOn(today)} />
              <Chip
                label="Ayer"
                selected={spentOn === yesterday}
                onPress={() => setSpentOn(yesterday)}
              />
              <Chip
                label={
                  spentOn !== today && spentOn !== yesterday
                    ? formatRelativeDay(spentOn, today)
                    : 'Otro día…'
                }
                selected={spentOn !== today && spentOn !== yesterday}
                onPress={() => pickDate(spentOn, setSpentOn)}
              />
            </View>
          </View>
          <Button
            label={cents ? `Guardar · ${formatEuros(cents)}` : 'Guardar'}
            disabled={!valid}
            onPress={() =>
              valid &&
              onSave({
                spentOn,
                concept: transfer ? 'Pago' : concept,
                cents: cents!,
                paidBy,
                toMemberId: transfer ? toMemberId : null,
              })
            }
          />
          {draft?.id && onDelete && (
            <Button label="Eliminar" variant="secondary" onPress={onDelete} />
          )}
          <Button
            label="Cancelar"
            variant="secondary"
            onPress={onClose}
            style={{ borderWidth: 0 }}
          />
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(28, 35, 33, 0.45)' },
  sheet: {
    maxHeight: '85%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.primary,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    height: 60,
    gap: spacing.xs,
  },
  input: { fontSize: 28, fontWeight: '700', color: colors.ink, minWidth: 96, textAlign: 'right' },
  unit: { fontSize: 20, color: colors.textSecondary },
  label: { fontSize: 13, fontWeight: '600', color: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
