import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { db } from '@/db/client';
import { useJointAccounts, useMascotOn, useMe, useMembers } from '@/db/hooks';
import {
  addJointAccount,
  canEditJointAccount,
  deleteJointAccount,
  updateJointAccount,
} from '@/db/jointAccounts';
import {
  accountShareText,
  defaultAccountName,
  isUsable,
  type JointAccount,
} from '@/domain/jointAccounts';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button, Card, Chip, EmptyState, SectionTitle, TextField } from '@/ui/components';
import { alertSheet } from '@/ui/confirm';
import { colors, radius, spacing } from '@/ui/theme';

type Draft = {
  id: string | null;
  name: string;
  /** El nombre lo escribió alguien (si no, se propone con sus titulares). */
  named: boolean;
  memberIds: string[];
  byPercent: boolean;
  percents: Record<string, string>;
};

/**
 * Cuentas conjuntas del hogar (0.102, lienzo 40, CC1–CC10). Atajo de «¿Quién pagó?»: elegir
 * una equivale a marcar a sus titulares con su reparto. Varias por hogar, cada una con los
 * titulares que sean (de dos personas a todo el hogar), y nunca obligatoria.
 */
export default function CuentasConjuntas() {
  const mascot = useMascotOn();
  const me = useMe();
  const people = useMembers();
  const accounts = useJointAccounts();
  const [draft, setDraft] = useState<Draft | null>(null);
  const active = new Set(people.map((p) => p.id));
  const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? 'Alguien que ya no está';
  const usable = accounts.filter((a) => isUsable(a, active));
  const archived = accounts.filter((a) => !isUsable(a, active));
  const canEdit = (a: JointAccount | null, ids?: string[]) =>
    canEditJointAccount(db, me?.id ?? null, a ?? { memberIds: ids ?? [] });

  const open = (a: JointAccount | null) =>
    setDraft(
      a
        ? {
            id: a.id,
            name: a.name,
            named: true,
            memberIds: a.memberIds.filter((id) => active.has(id)),
            byPercent: a.percents !== null,
            percents: Object.fromEntries(
              a.memberIds.map((id, i) => [id, a.percents ? String(a.percents[i]) : '']),
            ),
          }
        : {
            id: null,
            name: '',
            named: false,
            memberIds: me ? [me.id] : [],
            byPercent: false,
            percents: {},
          },
    );

  if (people.length < 2) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <EmptyState
          mascot={mascot ? 'thinking' : null}
          title="Hace falta más de una persona"
          body="Las cuentas conjuntas sirven para apuntar gastos pagados entre varias personas del hogar."
        />
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.body}>
        Atajo para «¿Quién pagó?»: al elegir la cuenta se marca a sus titulares con su reparto.
        Hogarín no lleva el saldo del banco; cada gasto guarda lo que puso cada persona.
      </Text>
      {usable.length === 0 && (
        <EmptyState
          mascot={mascot ? 'thinking' : null}
          title="Sin cuentas conjuntas"
          body="Créalas solo si os sirven: por ejemplo, la cuenta de una pareja o un bote común del piso."
        />
      )}
      {usable.map((a) => (
        <AccountRow key={a.id} account={a} nameOf={nameOf} onPress={() => open(a)} />
      ))}
      <Button label="Nueva cuenta conjunta" onPress={() => open(null)} />
      {archived.length > 0 && (
        <View style={{ gap: spacing.sm }}>
          <SectionTitle>Archivadas</SectionTitle>
          <Text style={styles.hint}>
            Les queda menos de dos titulares en el hogar. Sus gastos siguen igual.
          </Text>
          {archived.map((a) => (
            <AccountRow key={a.id} account={a} nameOf={nameOf} onPress={() => open(a)} />
          ))}
        </View>
      )}
      <AccountSheet
        draft={draft}
        people={people.map((p) => ({ id: p.id, name: p.name }))}
        canEdit={(ids) =>
          canEdit(draft?.id ? (accounts.find((a) => a.id === draft.id) ?? null) : null, ids)
        }
        onChange={setDraft}
        onClose={() => setDraft(null)}
      />
    </ScrollView>
  );
}

function AccountRow({
  account,
  nameOf,
  onPress,
}: {
  account: JointAccount;
  nameOf: (id: string) => string;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityHint="Ver o cambiar" onPress={onPress}>
      <Card style={styles.row}>
        <Ionicons name="wallet-outline" size={22} color={colors.textSecondary} />
        <View style={{ flex: 1 }}>
          <Text style={styles.strong}>{account.name}</Text>
          <Text style={styles.muted}>Titulares: {account.memberIds.map(nameOf).join(', ')}</Text>
          <Text style={styles.muted}>{accountShareText(account, nameOf)}</Text>
        </View>
      </Card>
    </Pressable>
  );
}

function AccountSheet({
  draft,
  people,
  canEdit,
  onChange,
  onClose,
}: {
  draft: Draft | null;
  people: { id: string; name: string }[];
  canEdit: (memberIds: string[]) => boolean;
  onChange: (d: Draft) => void;
  onClose: () => void;
}) {
  if (!draft) return null;
  const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? '';
  const ids = draft.memberIds;
  const name = draft.named ? draft.name : defaultAccountName(ids.map(nameOf));
  const percents = ids.map((id) => Number(draft.percents[id] || 0));
  const percentSum = percents.reduce((a, b) => a + b, 0);
  const percentsOk =
    !draft.byPercent ||
    (percents.every((p) => Number.isInteger(p) && p <= 100) && percentSum === 100);
  // CC8: sus titulares (antes o después del cambio) o quien administra el hogar.
  const editable = canEdit(ids);
  const valid = ids.length >= 2 && name.trim().length > 0 && percentsOk && editable;

  const toggle = (id: string) =>
    onChange({
      ...draft,
      memberIds: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
    });

  const save = () => {
    if (!valid) return;
    const input = {
      name: name.trim(),
      memberIds: ids,
      percents: draft.byPercent ? percents : null,
    };
    const now = new Date();
    if (draft.id) updateJointAccount(db, draft.id, input, now);
    else addJointAccount(db, input, now);
    onClose();
  };

  const remove = () => {
    const id = draft.id;
    if (!id) return;
    alertSheet(
      'Eliminar la cuenta',
      'Los gastos ya apuntados no cambian: guardan lo que puso cada persona.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            deleteJointAccount(db, id, new Date());
            onClose();
          },
        },
      ],
    );
  };

  return (
    <BottomSheet visible onClose={onClose} style={styles.sheet}>
      <ScrollView contentContainerStyle={{ gap: spacing.md }} keyboardShouldPersistTaps="handled">
        <Text style={styles.kicker}>{draft.id ? 'Cuenta conjunta' : 'Nueva cuenta conjunta'}</Text>
        <View style={{ gap: spacing.sm }}>
          <Text style={styles.label}>
            Titulares <Text style={styles.muted}>Dos personas o más</Text>
          </Text>
          <View style={styles.chips}>
            {people.map((p) => (
              <Chip
                key={p.id}
                label={p.name}
                selected={ids.includes(p.id)}
                onPress={() => toggle(p.id)}
              />
            ))}
          </View>
        </View>
        <TextField
          label="Nombre"
          value={name}
          onChangeText={(t) => onChange({ ...draft, name: t, named: true })}
          maxLength={60}
        />
        <View style={{ gap: spacing.sm }}>
          <Text style={styles.label}>Cómo pone cada titular</Text>
          <View style={styles.chips}>
            <Chip
              label="A partes iguales"
              selected={!draft.byPercent}
              onPress={() => onChange({ ...draft, byPercent: false })}
            />
            <Chip
              label="Por porcentaje"
              selected={draft.byPercent}
              onPress={() => onChange({ ...draft, byPercent: true })}
            />
          </View>
          {draft.byPercent &&
            ids.map((id) => (
              <View key={id} style={styles.pctRow}>
                <Text style={[styles.body, { flex: 1 }]}>{nameOf(id)}</Text>
                <TextInput
                  accessibilityLabel={`Porcentaje de ${nameOf(id)}`}
                  value={draft.percents[id] ?? ''}
                  onChangeText={(t) =>
                    onChange({
                      ...draft,
                      percents: { ...draft.percents, [id]: t.replace(/\D/g, '').slice(0, 3) },
                    })
                  }
                  keyboardType="number-pad"
                  placeholder="0"
                  placeholderTextColor={colors.textSecondary}
                  style={styles.pctInput}
                />
                <Text style={styles.muted}>%</Text>
              </View>
            ))}
          {draft.byPercent && (
            <Text style={[styles.hint, !percentsOk && { color: colors.danger }]}>
              {percentsOk ? 'Suma 100 %.' : `Suma ${percentSum} %; tiene que sumar 100 %.`}
            </Text>
          )}
        </View>
        {!editable && (
          <Text style={styles.hint}>
            La crean o cambian sus titulares o quien administra el hogar.
          </Text>
        )}
        <Button label={draft.id ? 'Guardar' : 'Crear'} disabled={!valid} onPress={save} />
        {draft.id && editable && <Button label="Eliminar" variant="secondary" onPress={remove} />}
        <Button label="Cancelar" variant="secondary" onPress={onClose} style={{ borderWidth: 0 }} />
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 80 },
  sheet: { maxHeight: '90%' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.primary,
  },
  label: { fontSize: 13, fontWeight: '600', color: colors.ink },
  strong: { fontSize: 15, fontWeight: '600', color: colors.ink },
  body: { fontSize: 14, color: colors.ink },
  muted: { fontSize: 13, fontWeight: '400', color: colors.textSecondary },
  hint: { fontSize: 12, color: colors.textSecondary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pctRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pctInput: {
    minWidth: 64,
    textAlign: 'right',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    fontSize: 15,
    color: colors.ink,
  },
});
