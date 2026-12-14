import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { addDays, formatRelativeDay, type ISODate } from '@/domain/dates';
import { defaultMinutes, frequencyLabel } from '@/domain/schedule';
import type { Intensity } from '@/domain/templates';
import { useToday } from '@/lib/useToday';

import { Button, Footer, Chip, FieldLabel, TextField } from './components';
import { pickDate } from './pickDate';
import { colors, spacing } from './theme';

export type TaskFormValues = {
  title: string;
  roomId: string;
  /** Con `multiRoom`: todas las habitaciones elegidas (la tarea se crea en cada una). */
  roomIds?: string[];
  frequencyDays: number;
  intensity: Intensity;
  /** Una sola vez (pendientes F3). */
  oneOff: boolean;
  /** Fecha de la puntual; null = sin fecha. */
  date: ISODate | null;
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
  /** Elegir varias habitaciones a la vez (al crear). */
  multiRoom?: boolean;
};

/** Formulario de tarea (crear y editar). */
export function TaskForm({ initial, rooms, submitLabel, onSubmit, extra, multiRoom }: Props) {
  const [title, setTitle] = useState(initial.title);
  const [roomIds, setRoomIds] = useState<string[]>(
    initial.roomIds ?? (initial.roomId ? [initial.roomId] : []),
  );
  const roomId = roomIds[0] ?? '';
  const pickRoom = (id: string) => {
    if (!multiRoom) return setRoomIds([id]);
    setRoomIds((cur) => (cur.includes(id) ? cur.filter((r) => r !== id) : [...cur, id]));
  };
  const allRooms = rooms.length > 1 && roomIds.length === rooms.length;
  const [frequencyDays, setFrequencyDays] = useState(initial.frequencyDays);
  const [custom, setCustom] = useState(!PRESETS.includes(initial.frequencyDays));
  const [customText, setCustomText] = useState(String(initial.frequencyDays));
  const [intensity, setIntensity] = useState<Intensity>(initial.intensity);
  const [oneOff, setOneOff] = useState(initial.oneOff);
  const [date, setDate] = useState<ISODate | null>(initial.date);
  const today = useToday();

  const days = custom ? parseInt(customText, 10) : frequencyDays;
  const valid =
    title.trim().length > 0 &&
    roomId !== '' &&
    (oneOff || (Number.isInteger(days) && days >= 1 && days <= 365));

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
          <FieldLabel>{multiRoom ? 'Habitaciones' : 'Habitación'}</FieldLabel>
          <View style={styles.chips}>
            {rooms.map((r) => (
              <Chip
                key={r.id}
                label={r.name}
                selected={roomIds.includes(r.id)}
                onPress={() => pickRoom(r.id)}
              />
            ))}
            {multiRoom && rooms.length > 1 && (
              <Chip
                label={allRooms ? 'Ninguna' : 'Todas'}
                selected={false}
                onPress={() => setRoomIds(allRooms ? [] : rooms.map((r) => r.id))}
              />
            )}
          </View>
          {multiRoom && (
            <Text style={styles.hint}>
              {roomIds.length > 1
                ? `Se creará en ${roomIds.length} habitaciones: una tarea en cada una, con su propio seguimiento.`
                : 'Puedes elegir varias: se crea una tarea en cada una.'}
            </Text>
          )}
        </View>

        <View style={styles.block}>
          <FieldLabel>Frecuencia</FieldLabel>
          <View style={styles.chips}>
            <Chip label="Una vez" selected={oneOff} onPress={() => setOneOff(true)} />
            {PRESETS.map((d) => (
              <Chip
                key={d}
                label={frequencyLabel(d)}
                selected={!oneOff && !custom && frequencyDays === d}
                onPress={() => {
                  setOneOff(false);
                  setCustom(false);
                  setFrequencyDays(d);
                }}
              />
            ))}
            <Chip
              label="Otra…"
              selected={!oneOff && custom}
              onPress={() => {
                setOneOff(false);
                setCustom(true);
              }}
            />
          </View>
          {oneOff && (
            <View style={{ gap: spacing.sm }}>
              <View style={styles.chips}>
                <Chip label="Sin fecha" selected={date === null} onPress={() => setDate(null)} />
                <Chip
                  label={date ? `Para ${formatRelativeDay(date, today)}` : 'Elegir fecha…'}
                  selected={date !== null}
                  onPress={() => pickDate(date ?? addDays(today, 1), setDate, today)}
                />
              </View>
              <Text style={styles.hint}>
                {date
                  ? 'Aparecerá ese día y, si no se hace, quedará vencida. Al hacerla, desaparece.'
                  : 'Aparece en Hoy cada día hasta que alguien la haga; entonces desaparece.'}
              </Text>
            </View>
          )}
          {!oneOff && custom && (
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
            Sirve para estimar el tiempo hasta que lo midas con el temporizador.
          </Text>
        </View>
        {extra}
      </ScrollView>
      <Footer>
        <Button
          label={submitLabel}
          disabled={!valid}
          onPress={() =>
            onSubmit({
              title,
              roomId,
              roomIds,
              frequencyDays: oneOff ? 1 : days,
              intensity,
              oneOff,
              date: oneOff ? date : null,
            })
          }
        />
      </Footer>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, gap: spacing.xl },
  block: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  hint: { fontSize: 12, color: colors.textSecondary },
});
