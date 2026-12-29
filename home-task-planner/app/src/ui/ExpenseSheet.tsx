import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import type { ExpenseInput } from '@/db/expenses';
import { addDays, formatRelativeDay, type ISODate } from '@/domain/dates';
import { formatEuros, parseEuros } from '@/domain/expenses';
import { payersResult } from '@/domain/jointAccounts';

import { Button, Chip, TextField } from './components';
import { PayerPicker } from './PayerPicker';
import { pickDate } from './pickDate';
import { usePayers } from './usePayers';
import { BottomSheet } from './BottomSheet';
import { colors, radius, spacing } from './theme';

export type ExpenseDraft = {
  /** Null para uno nuevo. */
  id: string | null;
  /** 'transfer': pago de una persona a otra para saldar. */
  kind: 'expense' | 'transfer';
  concept: string;
  cents: number | null;
  paidBy: string;
  /** Varias personas pagan (0.102): «id:céntimos,…». */
  paidSplit?: string | null;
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
  const payers = usePayers({
    payer: draft?.paidBy ?? '',
    split: draft?.paidSplit,
    isNew: !draft?.id,
    members,
  });
  const cents = parseEuros(text);
  const several = !transfer && members.length > 1;
  const result = several
    ? payersResult(payers.state, cents, payers.accounts)
    : paidBy
      ? { paidBy, paidSplit: null }
      : null;
  const valid =
    cents !== null &&
    result !== null &&
    (transfer ? toMemberId !== null && toMemberId !== paidBy : concept.trim().length > 0);
  const yesterday = addDays(today, -1);

  return (
    <BottomSheet visible={draft !== null} onClose={onClose} style={styles.sheet}>
      <ScrollView contentContainerStyle={{ gap: spacing.md }} keyboardShouldPersistTaps="handled">
        <Text style={styles.kicker} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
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
        {several ? (
          <PayerPicker
            state={payers.state}
            onChange={payers.setState}
            cents={cents}
            members={members}
            accounts={payers.accounts}
            onCreateAccount={payers.onCreateAccount}
            canCreate={payers.canCreate}
          />
        ) : (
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
        )}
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
          onPress={() => {
            if (!valid || !result) return;
            if (several) payers.remember();
            onSave({
              spentOn,
              concept: transfer ? 'Pago' : concept,
              cents: cents!,
              paidBy: result.paidBy,
              paidSplit: transfer ? null : result.paidSplit,
              toMemberId: transfer ? toMemberId : null,
            });
          }}
        />
        {draft?.id && onDelete && (
          <Button label="Eliminar" variant="secondary" onPress={onDelete} />
        )}
        <Button label="Cancelar" variant="secondary" onPress={onClose} style={{ borderWidth: 0 }} />
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: {
    maxHeight: '85%',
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
