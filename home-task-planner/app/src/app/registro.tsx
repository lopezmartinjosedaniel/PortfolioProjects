import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { changeCompletion, deleteCompletion, logCompletion } from '@/db/history';
import { useHistory, useMe, useMembers, useTaskViews } from '@/db/hooks';
import type { TaskView } from '@/db/views';
import { formatLongDate, formatRelativeDay, type ISODate } from '@/domain/dates';
import type { HistoryRecord } from '@/domain/stats';
import { useToday } from '@/lib/useToday';
import { Button, Card, Chip, FieldLabel, TextField } from '@/ui/components';
import { ErrorCard } from '@/ui/ErrorCard';
import { colors, fonts, radius, spacing, heading } from '@/ui/theme';
import { alertSheet } from '@/ui/confirm';

/**
 * Corregir un día (espec. HU12.1): con `id`, cambiar o borrar ese registro; sin él,
 * apuntar una tarea hecha el día `date` que no se marcó.
 */
export default function Registro() {
  const params = useLocalSearchParams<{ id?: string; date?: string }>();
  const today = useToday();
  const day: ISODate = params.date && params.date <= today ? params.date : today;
  const { views } = useTaskViews(today);
  const records = useHistory(day, day);
  const [taskId, setTaskId] = useState<string | null>(null);

  if (params.id) {
    const record = records.find((r) => r.id === params.id);
    if (!record) {
      return (
        <View style={styles.content}>
          <Text style={styles.help}>Ese registro ya no existe.</Text>
        </View>
      );
    }
    const task = views.find((v) => v.id === record.taskId);
    return <RecordForm key={record.id} day={day} today={today} record={record} task={task} />;
  }

  const task = views.find((v) => v.id === taskId);
  if (!task) return <TaskPicker views={views} day={day} today={today} onPick={setTaskId} />;
  return <RecordForm key={task.id} day={day} today={today} task={task} />;
}

function TaskPicker({
  views,
  day,
  today,
  onPick,
}: {
  views: TaskView[];
  day: ISODate;
  today: ISODate;
  onPick: (id: string) => void;
}) {
  const sorted = [...views].sort(
    (a, b) => a.roomName.localeCompare(b.roomName) || a.title.localeCompare(b.title),
  );
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.help}>
        ¿Qué se hizo {formatRelativeDay(day, today)} y no se marcó? Elige la tarea.
      </Text>
      {sorted.map((v) => (
        <Pressable
          key={v.id}
          accessibilityRole="button"
          onPress={() => onPick(v.id)}
          style={({ pressed }) => [styles.pickRow, pressed && { opacity: 0.7 }]}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.strong}>{v.title}</Text>
            <Text style={styles.help}>
              {v.roomName} · ~{v.estMinutes} min
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

function RecordForm({
  day,
  today,
  task,
  record,
}: {
  day: ISODate;
  today: ISODate;
  task: TaskView | undefined;
  record?: HistoryRecord;
}) {
  const me = useMe();
  const people = useMembers();
  const shared = people.length > 1;
  const everyone = people.map((p) => p.id);
  const [who, setWho] = useState<string[]>(
    record?.memberIds.length ? record.memberIds : me ? [me.id] : [],
  );
  const [minutesText, setMinutesText] = useState(String(record?.minutes ?? task?.estMinutes ?? 10));
  const [error, setError] = useState<unknown>(null);
  const minutes = Number.parseInt(minutesText, 10);
  const validMinutes = Number.isFinite(minutes) && minutes >= 1 && minutes <= 24 * 60;
  const both = shared && everyone.every((id) => who.includes(id));
  const title = record?.title ?? task?.title ?? '';

  const run = (work: () => void) => {
    setError(null);
    try {
      work();
      router.back();
    } catch (e) {
      setError(e);
    }
  };

  const save = () =>
    run(() => {
      const now = new Date();
      const memberIds = who.length ? who : me ? [me.id] : [];
      if (record) changeCompletion(db, record.id, { memberIds, minutes }, today, now);
      else if (task) {
        // Sin cambiar los minutos estimados se guardan como estimación, no como medidos.
        const typed = minutes !== task.estMinutes ? minutes : undefined;
        logCompletion(db, { taskId: task.id, day, memberIds, minutes: typed, today, now });
      }
    });

  const remove = () =>
    record &&
    alertSheet('Borrar el registro', `«${record.title}» dejará de contar como hecha ese día.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: () => run(() => deleteCompletion(db, record.id, new Date())),
      },
    ]);

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={{ gap: 2 }}>
        <Text style={styles.kicker} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
          {record ? 'Corregir' : 'Apuntar como hecha'}
        </Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.help}>
          {formatLongDate(day)}
          {(record?.roomName ?? task?.roomName) ? ` · ${record?.roomName ?? task?.roomName}` : ''}
        </Text>
      </View>

      {shared && (
        <Card style={{ gap: spacing.md }}>
          <FieldLabel>¿Quién la hizo?</FieldLabel>
          <View style={styles.chips}>
            {people.map((p) => (
              <Chip
                key={p.id}
                label={p.id === me?.id ? `${p.name} (tú)` : p.name}
                selected={!both && who.length === 1 && who[0] === p.id}
                onPress={() => setWho([p.id])}
              />
            ))}
            <Chip label="En común" selected={both} onPress={() => setWho(everyone)} />
          </View>
          <Text style={styles.help}>
            «En común» cuenta entera para cada persona, y va a su propio apartado.
          </Text>
        </Card>
      )}

      <Card style={{ gap: spacing.sm }}>
        <TextField
          label="Minutos"
          value={minutesText}
          onChangeText={setMinutesText}
          keyboardType="number-pad"
        />
        <Text style={[styles.help, !validMinutes && { color: colors.danger }]}>
          {validMinutes
            ? 'Si los cambias, cuentan como medidos y ajustan la duración estimada de la tarea.'
            : 'Escribe entre 1 y 1440 minutos.'}
        </Text>
      </Card>

      <Text style={styles.help}>
        {record
          ? 'Cambia el historial, las estadísticas y la carga de cada persona.'
          : 'Si es la vez más reciente, la tarea sigue desde ese día, como si se hubiera marcado entonces.'}
      </Text>

      {error !== null && <ErrorCard error={error} />}
      <Button label="Guardar" onPress={save} disabled={!validMinutes || (!record && !task)} />
      {record && <Button label="Borrar el registro" variant="danger" onPress={remove} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 60 },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.primary,
  },
  title: { fontSize: heading(22), fontFamily: fonts.heading, color: colors.ink },
  strong: { fontSize: 15, fontWeight: '600', color: colors.ink },
  help: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pickRow: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
});
