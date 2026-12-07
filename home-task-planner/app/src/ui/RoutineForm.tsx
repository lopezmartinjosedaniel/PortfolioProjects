import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import type { TaskView } from '@/db/views';
import { DAY_SHORT, daysLabel, formatTime, toggleDay, type DaysMask } from '@/domain/time';

import { Button, Chip, FieldLabel, IconButton, TextField } from './components';
import { pickTime } from './pickTime';
import { colors, radius, spacing } from './theme';

export type RoutineFormValues = {
  name: string;
  timeMinutes: number | null;
  daysMask: DaysMask;
  ownerMemberId: string | null;
  taskIds: string[];
};

type Props = {
  initial: RoutineFormValues;
  tasks: TaskView[];
  meId: string;
  submitLabel: string;
  onSubmit: (values: RoutineFormValues) => void;
  extra?: ReactNode;
};

const NAME_IDEAS = ['Rutina de mañana', 'Antes de salir', 'Rutina de noche', 'Sábado de limpieza'];

export function RoutineForm({ initial, tasks, meId, submitLabel, onSubmit, extra }: Props) {
  const [name, setName] = useState(initial.name);
  const [timeMinutes, setTimeMinutes] = useState(initial.timeMinutes);
  const [lastTime, setLastTime] = useState(initial.timeMinutes ?? 21 * 60);
  const [daysMask, setDaysMask] = useState(initial.daysMask);
  const [owner, setOwner] = useState(initial.ownerMemberId);
  const [taskIds, setTaskIds] = useState(initial.taskIds);

  const byId = new Map(tasks.map((t) => [t.id, t]));
  const selected = taskIds.map((id) => byId.get(id)).filter((t): t is TaskView => !!t);
  const available = tasks
    .filter((t) => !taskIds.includes(t.id))
    .sort((a, b) => a.roomName.localeCompare(b.roomName) || a.title.localeCompare(b.title));
  const minutes = selected.reduce((s, t) => s + t.estMinutes, 0);

  const move = (index: number, delta: number) => {
    const next = [...taskIds];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    setTaskIds(next);
  };

  const valid = name.trim().length > 0 && daysMask > 0 && selected.length > 0;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <TextField
          label="Nombre"
          value={name}
          onChangeText={setName}
          placeholder="Rutina de noche"
        />
        {!name && (
          <View style={styles.wrap}>
            {NAME_IDEAS.map((idea) => (
              <Chip key={idea} label={idea} selected={false} onPress={() => setName(idea)} />
            ))}
          </View>
        )}

        <View style={{ gap: spacing.sm }}>
          <FieldLabel>Días · {daysLabel(daysMask)}</FieldLabel>
          <View style={styles.days}>
            {DAY_SHORT.map((label, i) => {
              const on = (daysMask & (1 << i)) !== 0;
              return (
                <Pressable
                  key={label}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`Día ${label}`}
                  onPress={() => setDaysMask(toggleDay(daysMask, i))}
                  style={[styles.day, on ? styles.dayOn : styles.dayOff]}
                >
                  <Text style={[styles.dayLabel, on && { color: colors.surface }]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.reminderRow}>
          <View style={{ flex: 1 }}>
            <FieldLabel>Aviso</FieldLabel>
            <Text style={styles.help}>
              {timeMinutes === null
                ? 'Sin aviso: cada tarea usa el suyo.'
                : `Un solo aviso a las ${formatTime(timeMinutes)} con las tareas que toquen.`}
            </Text>
          </View>
          {timeMinutes !== null && (
            <Button
              label={formatTime(timeMinutes)}
              variant="secondary"
              onPress={() =>
                pickTime(timeMinutes, (m) => {
                  setTimeMinutes(m);
                  setLastTime(m);
                })
              }
            />
          )}
          <Switch
            accessibilityLabel="Avisar a una hora"
            value={timeMinutes !== null}
            onValueChange={(on) => setTimeMinutes(on ? lastTime : null)}
            trackColor={{ true: colors.primary, false: colors.border }}
            thumbColor={colors.surface}
          />
        </View>

        <View style={{ gap: spacing.sm }}>
          <FieldLabel>De quién es</FieldLabel>
          <View style={styles.wrap}>
            <Chip label="Mía" selected={owner === meId} onPress={() => setOwner(meId)} />
            <Chip
              label="De todo el hogar"
              selected={owner === null}
              onPress={() => setOwner(null)}
            />
          </View>
        </View>

        <View style={{ gap: spacing.sm }}>
          <FieldLabel>
            Tareas, en orden · {selected.length} · ~{minutes} min
          </FieldLabel>
          {selected.length === 0 && (
            <Text style={styles.help}>Añade abajo las tareas que haces seguidas.</Text>
          )}
          {selected.map((t, i) => (
            <View key={t.id} style={styles.item}>
              <Text style={styles.position}>{i + 1}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{t.title}</Text>
                <Text style={styles.help}>
                  {t.roomName} · ~{t.estMinutes} min
                </Text>
              </View>
              {i > 0 && (
                <IconButton
                  icon="arrow-up"
                  label={`Subir ${t.title}`}
                  onPress={() => move(i, -1)}
                />
              )}
              {i < selected.length - 1 && (
                <IconButton
                  icon="arrow-down"
                  label={`Bajar ${t.title}`}
                  onPress={() => move(i, 1)}
                />
              )}
              <IconButton
                icon="close"
                label={`Quitar ${t.title}`}
                onPress={() => setTaskIds(taskIds.filter((id) => id !== t.id))}
              />
            </View>
          ))}
        </View>

        {available.length > 0 && (
          <View style={{ gap: spacing.sm }}>
            <FieldLabel>Añadir tareas</FieldLabel>
            {available.map((t) => (
              <Pressable
                key={t.id}
                accessibilityRole="button"
                accessibilityLabel={`Añadir ${t.title}`}
                onPress={() => setTaskIds([...taskIds, t.id])}
                style={({ pressed }) => [styles.add, pressed && { opacity: 0.7 }]}
              >
                <Ionicons name="add-circle-outline" size={22} color={colors.primary} />
                <Text style={styles.itemTitle}>{t.title}</Text>
                <Text style={[styles.help, { marginLeft: 'auto' }]}>{t.roomName}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {extra}
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label={submitLabel}
          disabled={!valid}
          onPress={() =>
            onSubmit({ name: name.trim(), timeMinutes, daysMask, ownerMemberId: owner, taskIds })
          }
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, gap: spacing.xl, paddingBottom: spacing.xxl },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  dayOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  dayOff: { backgroundColor: colors.surface, borderColor: colors.border },
  dayLabel: { fontSize: 14, fontWeight: '700', color: colors.ink },
  reminderRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  help: { fontSize: 13, color: colors.textSecondary },
  item: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  position: { width: 22, fontSize: 15, fontWeight: '700', color: colors.primary },
  itemTitle: { fontSize: 15, fontWeight: '600', color: colors.ink },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    minHeight: 44,
  },
  footer: {
    padding: spacing.xl,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
});
