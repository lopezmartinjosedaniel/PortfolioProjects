import { Pressable, StyleSheet, Text, View } from 'react-native';

import { APPLIANCE_LIMITS } from '@/domain/appliances';
import { formatDateWithYear, type ISODate } from '@/domain/dates';

import { Chip, FieldLabel, TextField } from './components';
import { pickDate } from './pickDate';
import { colors, radius, spacing } from './theme';

export type ApplianceDraft = {
  name: string;
  roomId: string | null;
  brand: string;
  model: string;
  boughtOn: string | null;
  warrantyUntil: string | null;
  note: string;
};

function DateRow({
  label,
  value,
  today,
  onChange,
}: {
  label: string;
  value: string | null;
  today: ISODate;
  onChange: (v: string | null) => void;
}) {
  return (
    <View style={{ gap: spacing.sm }}>
      <FieldLabel>{label}</FieldLabel>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${value ? formatDateWithYear(value) : 'sin fecha'}`}
          onPress={() => pickDate((value ?? today) as ISODate, (d) => onChange(d))}
          style={styles.date}
        >
          <Text style={styles.dateText}>{value ? formatDateWithYear(value) : 'Elegir fecha'}</Text>
        </Pressable>
        {value && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Quitar ${label.toLowerCase()}`}
            onPress={() => onChange(null)}
            hitSlop={8}
          >
            <Text style={styles.clear}>Quitar</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

/** Ficha de un aparato (0.98, MA): todo opcional menos el nombre. */
export function ApplianceForm({
  draft,
  onChange,
  rooms,
  today,
}: {
  draft: ApplianceDraft;
  onChange: (d: ApplianceDraft) => void;
  rooms: { id: string; name: string }[];
  today: ISODate;
}) {
  const set = (patch: Partial<ApplianceDraft>) => onChange({ ...draft, ...patch });
  return (
    <View style={{ gap: spacing.md }}>
      <TextField
        label="Nombre"
        value={draft.name}
        onChangeText={(name) => set({ name })}
        maxLength={APPLIANCE_LIMITS.name}
      />
      <FieldLabel>Dónde está</FieldLabel>
      <View style={styles.wrap}>
        {rooms.map((r) => (
          <Chip
            key={r.id}
            label={r.name}
            selected={draft.roomId === r.id}
            onPress={() => set({ roomId: r.id })}
          />
        ))}
      </View>
      <TextField
        label="Marca (opcional)"
        value={draft.brand}
        onChangeText={(brand) => set({ brand })}
        maxLength={APPLIANCE_LIMITS.brand}
      />
      <TextField
        label="Modelo (opcional)"
        value={draft.model}
        onChangeText={(model) => set({ model })}
        maxLength={APPLIANCE_LIMITS.model}
      />
      <DateRow
        label="Comprado el (opcional)"
        value={draft.boughtOn}
        today={today}
        onChange={(boughtOn) => set({ boughtOn })}
      />
      <DateRow
        label="Garantía hasta (opcional)"
        value={draft.warrantyUntil}
        today={today}
        onChange={(warrantyUntil) => set({ warrantyUntil })}
      />
      <TextField
        label="Nota (opcional)"
        value={draft.note}
        onChangeText={(note) => set({ note })}
        placeholder="Dónde está el manual, teléfono del técnico…"
        maxLength={APPLIANCE_LIMITS.note}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  date: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  dateText: { fontSize: 15, color: colors.ink },
  clear: { fontSize: 14, fontWeight: '700', color: colors.primaryDark },
});
