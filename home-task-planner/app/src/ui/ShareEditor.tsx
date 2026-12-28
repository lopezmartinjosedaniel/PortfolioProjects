import { Text, View } from 'react-native';

import { Card, Chip, FieldLabel } from './components';
import { colors, spacing } from './theme';

export type ShareMode = 'rotating' | 'fixed' | 'joint';

export type ShareValue = {
  mode: ShareMode;
  fixedMemberId: string | null;
  assignedMemberId: string | null;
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
          label="Juntos"
          selected={mode === 'joint'}
          onPress={() => onChange({ ...value, mode: 'joint', fixedMemberId: null })}
        />
      </View>
      <Text style={{ fontSize: 13, color: colors.inkMuted }}>
        {mode === 'rotating'
          ? 'Va pasando a quien menos carga lleve. Ahora le toca a (al hacerla vuelve a repartirse):'
          : mode === 'fixed'
            ? 'Siempre la misma persona.'
            : 'La hacéis entre todos: cuenta para cada uno.'}
      </Text>
      {mode === 'rotating' && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {people.map((p) => (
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

/**
 * Qué guardar: el modo si cambia (y con él se reasigna) y, en una rotativa, a quién le toca
 * si se eligió a mano otra persona.
 */
export function shareChanges(
  before: ShareValue,
  after: ShareValue,
): { mode: boolean; assignee: string | null } {
  const mode = before.mode !== after.mode || before.fixedMemberId !== after.fixedMemberId;
  const assignee =
    after.mode === 'rotating' &&
    after.assignedMemberId !== null &&
    after.assignedMemberId !== before.assignedMemberId
      ? after.assignedMemberId
      : null;
  return { mode, assignee };
}
