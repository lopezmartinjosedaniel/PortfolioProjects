import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { defaultMinutes, frequencyLabel } from '@/domain/schedule';
import type { Intensity } from '@/domain/templates';

import { Button, Chip, FieldLabel, TextField } from './components';
import { colors, spacing } from './theme';

export type TaskFormValues = {
  title: string;
  roomId: string;
  frequencyDays: number;
  intensity: Intensity;
};

const PRESETS = [1, 2, 3, 7, 14, 30];
const INTENSITIES: { value: Intensity; label: string }[] = [
  { value: 1, label: 'Baja' },
  { value: 2, label: 'Media' },
  { value: 3, label: 'Alta' },
];

type Props = {
  initial: TaskFormValues;
  rooms: { id: string; name: string }[];
  submitLabel: string;
  onSubmit: (values: TaskFormValues) => void;
  extra?: React.ReactNode;
};

/** Formulario de tarea (crear y editar). */
export function TaskForm({ initial, rooms, submitLabel, onSubmit, extra }: Props) {
  const [title, setTitle] = useState(initial.title);
  const [roomId, setRoomId] = useState(initial.roomId);
  const [frequencyDays, setFrequencyDays] = useState(initial.frequencyDays);
  const [custom, setCustom] = useState(!PRESETS.includes(initial.frequencyDays));
  const [customText, setCustomText] = useState(String(initial.frequencyDays));
  const [intensity, setIntensity] = useState<Intensity>(initial.intensity);

  const days = custom ? parseInt(customText, 10) : frequencyDays;
  const valid =
    title.trim().length > 0 && roomId !== '' && Number.isInteger(days) && days >= 1 && days <= 365;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <TextField
          label="¿Qué hay que hacer?"
          value={title}
          onChangeText={setTitle}
          placeholder="Limpiar el horno"
        />

        <View style={styles.block}>
          <FieldLabel>Habitación</FieldLabel>
          <View style={styles.chips}>
            {rooms.map((r) => (
              <Chip
                key={r.id}
                label={r.name}
                selected={roomId === r.id}
                onPress={() => setRoomId(r.id)}
              />
            ))}
          </View>
        </View>

        <View style={styles.block}>
          <FieldLabel>Frecuencia</FieldLabel>
          <View style={styles.chips}>
            {PRESETS.map((d) => (
              <Chip
                key={d}
                label={frequencyLabel(d)}
                selected={!custom && frequencyDays === d}
                onPress={() => {
                  setCustom(false);
                  setFrequencyDays(d);
                }}
              />
            ))}
            <Chip label="Otra…" selected={custom} onPress={() => setCustom(true)} />
          </View>
          {custom && (
            <TextField
              label="Cada cuántos días"
              value={customText}
              onChangeText={setCustomText}
              keyboardType="number-pad"
            />
          )}
        </View>

        <View style={styles.block}>
          <FieldLabel>Intensidad</FieldLabel>
          <View style={styles.chips}>
            {INTENSITIES.map((i) => (
              <Chip
                key={i.value}
                label={`${i.label} · ~${defaultMinutes(i.value)} min`}
                selected={intensity === i.value}
                onPress={() => setIntensity(i.value)}
              />
            ))}
          </View>
          <Text style={styles.hint}>
            Sirve para estimar el tiempo hasta que uses el temporizador (fase 2).
          </Text>
        </View>
        {extra}
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label={submitLabel}
          disabled={!valid}
          onPress={() => onSubmit({ title, roomId, frequencyDays: days, intensity })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, gap: spacing.xl },
  block: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  hint: { fontSize: 12, color: colors.textSecondary },
  footer: {
    padding: spacing.xl,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
});
