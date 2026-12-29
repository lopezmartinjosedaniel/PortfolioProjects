import Ionicons from '@expo/vector-icons/Ionicons';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useMembers, useTaskViews } from '@/db/hooks';
import { planTask, unplanTask, type PlanWho } from '@/db/planning';
import type { TaskView } from '@/db/views';
import {
  addDays,
  formatLongDate,
  formatRelativeDay,
  parseISODate,
  toISODate,
  type ISODate,
} from '@/domain/dates';
import { formatTime } from '@/domain/time';
import { useToday } from '@/lib/useToday';
import { Toggle } from '@/ui/Toggle';
import { Button, Card, Chip, FieldLabel } from '@/ui/components';
import { pickTime } from '@/ui/pickTime';
import { useBusyDays } from '@/calendar/busyDays';
import { busyLabel } from '@/domain/busyDays';
import { colors, fonts, radius, spacing, heading } from '@/ui/theme';
import { dateNames } from '@/domain/dateNames';

/**
 * Planificar una tarea en un día, hora y responsable (espec. HU12.2).
 * Con `task` se planifica esa tarea; sin ella, primero se elige cuál («+ Planificar aquí»).
 */
export default function Planificar() {
  const params = useLocalSearchParams<{ task?: string; date?: string }>();
  const today = useToday();
  const { views } = useTaskViews(today);
  const [taskId, setTaskId] = useState<string | null>(params.task ?? null);
  const task = views.find((v) => v.id === taskId);

  if (!task) {
    return (
      <TaskPicker
        views={views}
        day={params.date ?? today}
        today={today}
        onPick={(id) => setTaskId(id)}
      />
    );
  }
  return (
    <PlanForm
      key={task.id}
      task={task}
      today={today}
      initialDate={params.date ?? task.pinnedDate ?? (task.due < today ? today : task.due)}
    />
  );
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
  // Primero lo más urgente: es lo que más sentido tiene adelantar.
  const sorted = [...views]
    .filter((v) => !v.doneTodayId || day > today)
    .sort((a, b) => b.urgency - a.urgency || a.title.localeCompare(b.title));
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.help}>
        ¿Qué quieres hacer {formatRelativeDay(day, today)}? Elige una tarea.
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
              {v.roomName} · toca {formatRelativeDay(v.due, today)} · ~{v.estMinutes} min
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

function PlanForm({
  task,
  today,
  initialDate,
}: {
  task: TaskView;
  today: ISODate;
  initialDate: ISODate;
}) {
  const people = useMembers();
  const shared = people.length > 1;
  const [date, setDate] = useState<ISODate>(initialDate < today ? today : initialDate);
  // Días llenos (0.97, DL1 A): se marcan para no elegirlos sin querer.
  const busy = useBusyDays(today);
  const dateLoad = busy.loads.get(date);
  const [minutes, setMinutes] = useState<number | null>(task.pinnedMinutes);
  const [who, setWho] = useState<PlanWho | null>(
    task.mode === 'joint' || !task.assignedMemberId
      ? null
      : { kind: 'member', memberId: task.assignedMemberId },
  );
  const nextDays = Array.from({ length: 7 }, (_, i) => addDays(today, i));

  const pickDate = () =>
    DateTimePickerAndroid.open({
      value: parseISODate(date),
      minimumDate: parseISODate(today),
      mode: 'date',
      onChange: (event, picked) => {
        if (event.type === 'set' && picked) setDate(toISODate(picked));
      },
    });

  const save = () => {
    const now = new Date();
    planTask(db, task.id, { date, minutes, who: who ?? undefined, today, now });
    router.back();
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={{ gap: 2 }}>
        <Text style={styles.kicker} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
          Planificar
        </Text>
        <Text style={styles.title}>{task.title}</Text>
        <Text style={styles.help}>
          {task.roomName} · ~{task.estMinutes} min · ahora toca {formatRelativeDay(task.due, today)}
        </Text>
      </View>

      <Card style={{ gap: spacing.md }}>
        <FieldLabel>Día</FieldLabel>
        <View style={styles.chips}>
          {nextDays.map((d) => (
            <Chip
              key={d}
              label={`${d === today ? 'Hoy' : d === addDays(today, 1) ? 'Mañana' : formatShort(d)}${busy.full.has(d) ? ' · lleno' : ''}`}
              selected={date === d}
              onPress={() => setDate(d)}
            />
          ))}
          <Chip label="Otra fecha…" selected={!nextDays.includes(date)} onPress={pickDate} />
        </View>
        <Text style={styles.help}>{formatLongDate(date)}</Text>
        {busy.full.has(date) && dateLoad && (
          <Text style={[styles.help, { color: colors.warningText }]}>
            Ese día tienes {busyLabel(dateLoad)} en tu calendario: es un día lleno.
          </Text>
        )}
      </Card>

      <Card style={{ gap: spacing.md }}>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <FieldLabel>A una hora</FieldLabel>
            <Text style={styles.help}>
              {minutes === null
                ? 'A lo largo del día; avisa a la hora de siempre.'
                : `El aviso de ese día pasa a las ${formatTime(minutes)}.`}
            </Text>
          </View>
          {minutes !== null && (
            <Button
              label={formatTime(minutes)}
              variant="secondary"
              onPress={() => pickTime(minutes, setMinutes)}
            />
          )}
          <Toggle
            accessibilityLabel="A una hora"
            value={minutes !== null}
            onValueChange={(on) => (on ? pickTime(18 * 60, setMinutes) : setMinutes(null))}
          />
        </View>
      </Card>

      {shared && task.mode !== 'joint' && (
        <Card style={{ gap: spacing.md }}>
          <FieldLabel>¿Quién?</FieldLabel>
          <View style={styles.chips}>
            {people.map((p) => (
              <Chip
                key={p.id}
                label={p.name}
                selected={who?.kind === 'member' && who.memberId === p.id}
                onPress={() => setWho({ kind: 'member', memberId: p.id })}
              />
            ))}
            <Chip
              label="Rotación"
              selected={who?.kind === 'rotation'}
              onPress={() => setWho({ kind: 'rotation' })}
            />
          </View>
          <Text style={styles.help}>
            «Rotación» la da a quien menos carga lleve. Para hacerla siempre en común, elige «En
            común» en el reparto de la tarea.
          </Text>
        </Card>
      )}

      <Button label="Planificar" onPress={save} />
      {task.pinnedDate && (
        <Button
          label="Quitar planificación"
          variant="secondary"
          onPress={() => {
            unplanTask(db, task.id, new Date());
            router.back();
          }}
        />
      )}
    </ScrollView>
  );
}

const SHORT_DAYS = dateNames().weekdaysShort;
function formatShort(day: ISODate): string {
  const d = parseISODate(day);
  return `${SHORT_DAYS[d.getDay()]} ${d.getDate()}`;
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
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pickRow: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
});
