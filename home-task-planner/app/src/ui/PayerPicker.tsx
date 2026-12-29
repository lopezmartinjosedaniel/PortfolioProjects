import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { formatEuros } from '@/domain/expenses';
import {
  adjustedSum,
  defaultAccountName,
  equalPicks,
  payersResult,
  type JointAccount,
  type PayerState,
} from '@/domain/jointAccounts';

import { Button, Chip } from './components';
import { colors, radius, spacing } from './theme';

type Props = {
  state: PayerState;
  onChange: (next: PayerState) => void;
  /** Importe total (céntimos) o null si aún no hay uno válido. */
  cents: number | null;
  members: { id: string; name: string }[];
  /** Cuentas conjuntas que se pueden usar (con dos titulares o más en el hogar). */
  accounts: JointAccount[];
  /** CC5: crear una cuenta conjunta con las personas marcadas. Sin él no se ofrece. */
  onCreateAccount?: (memberIds: string[], name: string) => string | null;
  /** CC8: si quien usa el móvil puede crear una cuenta con esas personas. */
  canCreate?: (memberIds: string[]) => boolean;
};

const toText = (cents: number) => (cents / 100).toFixed(2).replace('.', ',');

/**
 * «¿Quién pagó?» con una o varias personas y cuentas conjuntas (lienzo 40, PG1–PG3 y CC5–CC6).
 * De entrada, a partes iguales entre lo elegido; «Ajustar importes» para poner lo de cada persona.
 */
export function PayerPicker({
  state,
  onChange,
  cents,
  members,
  accounts,
  onCreateAccount,
  canCreate,
}: Props) {
  const [creating, setCreating] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const nameOf = (id: string) => members.find((m) => m.id === id)?.name ?? 'Alguien que ya no está';
  const labelOf = (key: string) =>
    key.startsWith('a:')
      ? (accounts.find((a) => `a:${a.id}` === key)?.name ?? 'Cuenta')
      : nameOf(key.slice(2));

  const toggle = (key: string) => {
    setNotice(null);
    const on = state.keys.includes(key);
    const keys = on ? state.keys.filter((k) => k !== key) : [...state.keys, key];
    const amounts = state.amounts && keys.length > 1 ? { ...state.amounts } : null;
    if (amounts && !on) amounts[key] = '';
    onChange({ keys, amounts });
  };

  const adjust = () => {
    // Empieza con lo de entrada (a partes iguales), para cambiar solo lo que haga falta.
    const picks = cents ? equalPicks(cents, state.keys) : [];
    const amounts = Object.fromEntries(
      state.keys.map((k, i) => [k, picks[i] ? toText(picks[i].cents) : '']),
    );
    onChange({ ...state, amounts });
  };

  const people = state.keys.filter((k) => k.startsWith('m:')).map((k) => k.slice(2));
  const result = payersResult(state, cents, accounts);
  const sum = adjustedSum(state);

  const startCreate = () => {
    if (people.length < 2) {
      setNotice('Marca primero a sus titulares: dos personas o más.');
      return;
    }
    if (canCreate && !canCreate(people)) {
      setNotice('La crean sus titulares o quien administra el hogar.');
      return;
    }
    setNotice(null);
    setCreating(defaultAccountName(people.map(nameOf)));
  };

  const create = () => {
    if (!onCreateAccount || creating === null || !creating.trim()) return;
    const id = onCreateAccount(people, creating.trim());
    setCreating(null);
    if (id) {
      // La cuenta sustituye a sus titulares en lo elegido.
      const keys = [`a:${id}`, ...state.keys.filter((k) => !k.startsWith('m:'))];
      onChange({ keys, amounts: null });
    }
  };

  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={styles.label}>
        ¿Quién pagó? <Text style={styles.muted}>Una o varias personas</Text>
      </Text>
      <View style={styles.chips}>
        {accounts.map((a) => (
          <Chip
            key={a.id}
            label={a.name}
            selected={state.keys.includes(`a:${a.id}`)}
            onPress={() => toggle(`a:${a.id}`)}
          />
        ))}
        {members.map((m) => (
          <Chip
            key={m.id}
            label={m.name}
            selected={state.keys.includes(`m:${m.id}`)}
            onPress={() => toggle(`m:${m.id}`)}
          />
        ))}
      </View>

      {state.amounts ? (
        <View style={{ gap: spacing.xs }}>
          <Text style={styles.label}>¿Cuánto puso cada parte?</Text>
          {state.keys.map((key) => (
            <View key={key} style={styles.amountRow}>
              <Text style={[styles.body, { flex: 1 }]} numberOfLines={1}>
                {labelOf(key)}
              </Text>
              <TextInput
                accessibilityLabel={`Importe de ${labelOf(key)} en euros`}
                value={state.amounts![key] ?? ''}
                onChangeText={(t) =>
                  onChange({
                    ...state,
                    amounts: { ...state.amounts!, [key]: t.replace(/[^0-9.,]/g, '') },
                  })
                }
                keyboardType="decimal-pad"
                placeholder="0,00"
                placeholderTextColor={colors.textSecondary}
                style={styles.amountInput}
                maxLength={9}
              />
              <Text style={styles.muted}>€</Text>
            </View>
          ))}
          <Text style={[styles.hint, sum !== cents && { color: colors.danger }]}>
            {cents === null
              ? 'Escribe antes el importe total.'
              : sum === cents
                ? `Suma ${formatEuros(cents)}. Cuadra.`
                : `Suma ${sum === null ? '—' : formatEuros(sum)} de ${formatEuros(cents)}.`}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => onChange({ ...state, amounts: null })}
            hitSlop={8}
          >
            <Text style={styles.link}>Repartir a partes iguales</Text>
          </Pressable>
        </View>
      ) : (
        result &&
        (result.parts.length > 1 || state.keys.length > 1) && (
          <View style={{ gap: spacing.xs }}>
            <Text style={styles.hint}>
              {result.parts.map((p) => `${nameOf(p.memberId)} ${formatEuros(p.cents)}`).join(' · ')}
            </Text>
            {state.keys.length > 1 && (
              <Pressable accessibilityRole="button" onPress={adjust} hitSlop={8}>
                <Text style={styles.link}>Ajustar importes</Text>
              </Pressable>
            )}
          </View>
        )
      )}
      {state.keys.length === 0 && <Text style={styles.hint}>Elige quién pagó.</Text>}

      {onCreateAccount && members.length > 1 && creating === null && (
        <Pressable accessibilityRole="button" onPress={startCreate} hitSlop={8}>
          <Text style={styles.link}>+ Cuenta conjunta</Text>
        </Pressable>
      )}
      {notice && <Text style={styles.hint}>{notice}</Text>}
      {creating !== null && (
        <View style={styles.create}>
          <Text style={styles.label}>Nueva cuenta conjunta de {people.map(nameOf).join(', ')}</Text>
          <TextInput
            accessibilityLabel="Nombre de la cuenta conjunta"
            value={creating}
            onChangeText={setCreating}
            maxLength={60}
            style={styles.nameInput}
          />
          <Text style={styles.hint}>
            A partes iguales entre sus titulares. El reparto se cambia en Gastos › Cuentas
            conjuntas.
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button
              label="Crear cuenta"
              onPress={create}
              disabled={!creating.trim()}
              style={{ flex: 1 }}
            />
            <Button
              label="Cancelar"
              variant="secondary"
              onPress={() => setCreating(null)}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '600', color: colors.ink },
  muted: { fontSize: 12, fontWeight: '400', color: colors.textSecondary },
  body: { fontSize: 14, color: colors.ink },
  hint: { fontSize: 12, color: colors.textSecondary },
  link: { fontSize: 14, fontWeight: '600', color: colors.primary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  amountInput: {
    minWidth: 96,
    textAlign: 'right',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    fontSize: 15,
    color: colors.ink,
  },
  create: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  nameInput: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    fontSize: 15,
    color: colors.ink,
  },
});
