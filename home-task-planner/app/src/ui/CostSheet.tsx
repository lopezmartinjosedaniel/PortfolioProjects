import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { formatEuros, parseEuros } from '@/domain/expenses';
import { payersResult } from '@/domain/jointAccounts';

import { Button } from './components';
import { PayerPicker } from './PayerPicker';
import { usePayers } from './usePayers';
import { BottomSheet } from './BottomSheet';
import { colors, fonts, radius, spacing, heading } from './theme';

/** Lo que costó y quién lo pagó; `paidSplit` si pagaron varias personas (0.102). */
export type Cost = { cents: number; paidBy: string; paidSplit: string | null };

type Props = {
  /** Visible si hay título (el de la compra). */
  title: string | null;
  members: { id: string; name: string }[];
  /** Quién pagó, por defecto: quien la marca. */
  payer: string;
  initialCents?: number | null;
  /** Lo que puso cada persona, si ya lo pagaron varias («id:céntimos,…»). */
  initialSplit?: string | null;
  saveLabel?: string;
  onSave: (cost: Cost) => void;
  onClose: () => void;
};

/** Hoja para apuntar lo que costó una compra y quién la pagó (HU6.8). */
export function CostSheet(props: Props) {
  // La clave reinicia el campo cada vez que se abre con otra compra.
  return (
    <CostSheetContent
      key={`${props.title}|${props.payer}|${props.initialCents ?? ''}|${props.initialSplit ?? ''}`}
      {...props}
    />
  );
}

function CostSheetContent({
  title,
  members,
  payer,
  initialCents,
  initialSplit,
  saveLabel = 'Guardar',
  onSave,
  onClose,
}: Props) {
  const [text, setText] = useState(
    initialCents ? formatEuros(initialCents).replace(/[^\d,]/g, '') : '',
  );
  const payers = usePayers({
    payer,
    split: initialSplit,
    isNew: !initialCents,
    members,
  });
  const cents = parseEuros(text);
  const several = members.length > 1;
  const result = several
    ? payersResult(payers.state, cents, payers.accounts)
    : cents
      ? { paidBy: payer, paidSplit: null }
      : null;

  return (
    <BottomSheet visible={title !== null} onClose={onClose} style={styles.sheet}>
      <ScrollView contentContainerStyle={{ gap: spacing.md }} keyboardShouldPersistTaps="handled">
        <Text style={styles.kicker} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
          Coste de la compra
        </Text>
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
        {several && (
          <PayerPicker
            state={payers.state}
            onChange={payers.setState}
            cents={cents}
            members={members}
            accounts={payers.accounts}
            onCreateAccount={payers.onCreateAccount}
            canCreate={payers.canCreate}
          />
        )}
        <Text style={styles.hint}>
          Cuenta para el saldo del mes: el gasto se reparte a partes iguales en el hogar.
        </Text>
        <Button
          label={cents ? `${saveLabel} · ${formatEuros(cents)}` : saveLabel}
          disabled={cents === null || result === null}
          onPress={() => {
            if (cents === null || result === null) return;
            if (several) payers.remember();
            onSave({ cents, paidBy: result.paidBy, paidSplit: result.paidSplit });
          }}
        />
        <Button label="Cancelar" variant="secondary" onPress={onClose} style={{ borderWidth: 0 }} />
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: {
    gap: spacing.md,
    maxHeight: '90%',
  },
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
