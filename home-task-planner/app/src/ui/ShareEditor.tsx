import { Text, View } from 'react-native';

import { formatEligible } from '@/domain/eligible';

import { Card, Chip, FieldLabel } from './components';
import { colors, spacing } from './theme';

export type ShareMode = 'rotating' | 'fixed' | 'joint';

export type ShareValue = {
  mode: ShareMode;
  fixedMemberId: string | null;
  assignedMemberId: string | null;
  /** «Quién puede hacerla» (0.101, SB6): ids elegidos; todas por defecto. */
  eligible?: string[];
};

type Props = {
  people: { id: string; name: string }[];
  value: ShareValue;
  onChange: (value: ShareValue) => void;
};

/**
 * Reparto de una tarea dentro de «Editar la tarea» (0.45; antes estaba en la ficha que se
 * abre desde Hoy). Se guarda con el resto del formulario. Con una sola persona no sale.
 */
export function ShareEditor({ people, value, onChange }: Props) {
  if (people.length < 2) return null;
  const { mode } = value;
  return (
    <Card style={{ gap: spacing.md }}>
      <FieldLabel>Reparto</FieldLabel>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <Chip
          label="Rotar"
          selected={mode === 'rotating'}
          onPress={() => onChange({ ...value, mode: 'rotating', fixedMemberId: null })}
        />
        {people.map((p) => (
          <Chip
            key={p.id}
            label={`Siempre ${p.name}`}
            selected={mode === 'fixed' && value.fixedMemberId === p.id}
            onPress={() => onChange({ mode: 'fixed', fixedMemberId: p.id, assignedMemberId: p.id })}
          />
        ))}
        <Chip
          label="En común"
          selected={mode === 'joint'}
          onPress={() => onChange({ ...value, mode: 'joint', fixedMemberId: null })}
        />
      </View>
      <Text style={{ fontSize: 13, color: colors.inkMuted }}>
        {mode === 'rotating'
          ? 'Va pasando a quien menos carga lleve (al hacerla vuelve a repartirse).'
          : mode === 'fixed'
            ? 'Siempre la misma persona.'
            : 'La hacéis en común: cuenta entera para cada persona.'}
      </Text>
      {mode === 'rotating' && (
        <>
          <FieldLabel>Quién puede hacerla</FieldLabel>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {people.map((p) => {
              const chosen = value.eligible ?? people.map((x) => x.id);
              const on = chosen.includes(p.id);
              return (
                <Chip
                  key={p.id}
                  label={on ? `✓ ${p.name}` : p.name}
                  selected={on}
                  onPress={() => {
                    const next = on ? chosen.filter((id) => id !== p.id) : [...chosen, p.id];
                    // Al menos una persona.
                    if (next.length === 0) return;
                    const assigned =
                      value.assignedMemberId && next.includes(value.assignedMemberId)
                        ? value.assignedMemberId
                        : null;
                    onChange({ ...value, eligible: next, assignedMemberId: assigned });
                  }}
                />
              );
            })}
          </View>
          <Text style={{ fontSize: 13, color: colors.inkMuted }}>
            {eligibleHelp(people, value.eligible)}
          </Text>
          <FieldLabel>Ahora le toca a</FieldLabel>
        </>
      )}
      {mode === 'rotating' && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {people
            .filter((p) => (value.eligible ?? [p.id]).includes(p.id))
            .map((p) => (
              <Chip
                key={p.id}
                label={p.name}
                selected={value.assignedMemberId === p.id}
                onPress={() => onChange({ ...value, assignedMemberId: p.id })}
              />
            ))}
        </View>
      )}
    </Card>
  );
}

/** Ayuda bajo «Quién puede hacerla». */
export function eligibleHelp(people: { id: string; name: string }[], eligible?: string[]): string {
  const names = people.filter((p) => !eligible || eligible.includes(p.id)).map((p) => p.name);
  if (!eligible || names.length === people.length) return 'Todas las personas (por defecto).';
  if (names.length === 1) return `Solo ${names[0]}: la tarea es suya.`;
  return `Rota entre ${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}.`;
}

/**
 * Qué guardar: el modo si cambia (y con él se reasigna) y, en una rotativa, a quién le toca
 * si se eligió a mano otra persona.
 */
export function shareChanges(
  before: ShareValue,
  after: ShareValue,
  everyone: string[] = [],
): { mode: boolean; assignee: string | null; eligible: { value: string | null } | null } {
  const mode = before.mode !== after.mode || before.fixedMemberId !== after.fixedMemberId;
  const was = formatEligible(before.eligible ?? everyone, everyone);
  const now =
    after.mode === 'rotating' ? formatEligible(after.eligible ?? everyone, everyone) : was;
  const eligible = now !== was ? { value: now } : null;
  const assignee =
    after.mode === 'rotating' &&
    after.assignedMemberId !== null &&
    after.assignedMemberId !== before.assignedMemberId
      ? after.assignedMemberId
      : null;
  return { mode, assignee, eligible };
}
