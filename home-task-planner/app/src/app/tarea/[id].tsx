import { eq } from 'drizzle-orm';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { db } from '@/db/client';
import { setTaskReminder } from '@/db/habitsRepo';
import {
  useMe,
  useReminders,
  useRooms,
  useRoutineViews,
  useTaskSteps,
  useTaskViews,
} from '@/db/hooks';
import { completedBy } from '@/db/offline';
import { completeTask, deleteTask, updateTask } from '@/db/repo';
import { setTaskSteps } from '@/db/steps';
import { tasks } from '@/db/schema';
import { chainOptionsFor, chainedAfter } from '@/domain/chains';
import { formatRelativeDay, toISODate } from '@/domain/dates';
import { formatTime } from '@/domain/time';
import { beginTimer } from '@/lib/timerActions';
import { isShoppingTask, openBring } from '@/lib/bring';
import { useToday } from '@/lib/useToday';
import { ensureNotificationPermission } from '@/notifications/setup';
import { Button, Card, FieldLabel } from '@/ui/components';
import { MinutesSheet } from '@/ui/MinutesSheet';
import { pickTime } from '@/ui/pickTime';
import { RequestCard } from '@/ui/RequestCard';
import { ShareCard } from '@/ui/ShareCard';
import { StepsChecklist } from '@/ui/StepsChecklist';
import { TaskForm } from '@/ui/TaskForm';
import { useCostPrompt } from '@/ui/useCostPrompt';
import { afterLabel, waitLabel } from '@/ui/TaskRow';
import { colors, spacing } from '@/ui/theme';

export default function EditarTarea() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const today = useToday();
  const rooms = useRooms();
  const { views } = useTaskViews(today);
  const routines = useRoutineViews(today, views);
  const reminders = useReminders();
  const me = useMe();
  const [manual, setManual] = useState(false);
  const cost = useCostPrompt();
  const view = views.find((v) => v.id === id);
  const next = chainedAfter(views, id);
  const steps = useTaskSteps(id);
  const row = db.select().from(tasks).where(eq(tasks.id, id)).get();
  if (!row || row.deletedAt || rooms.length === 0) return null;

  const own = me ? reminders.find((r) => r.taskId === row.id && r.memberId === me.id) : undefined;
  const routine = routines.find(
    (r) => r.enabled && r.timeMinutes !== null && r.tasks.some((t) => t.id === row.id),
  );
  let reminderText = 'Sin aviso. Elige una hora o define una hora por defecto en Hogar.';
  if (own) reminderText = `Cada día que toque, a las ${formatTime(own.timeMinutes)}.`;
  else if (me?.defaultReminderMinutes != null) {
    reminderText = `A tu hora por defecto: ${formatTime(me.defaultReminderMinutes)}.`;
  }
  if (routine) {
    reminderText = `Los días de «${routine.name}» avisa la rutina a las ${formatTime(routine.timeMinutes!)}. ${own ? `Los demás días, a las ${formatTime(own.timeMinutes)}.` : ''}`;
  }

  const chooseTime = () => {
    if (!me) return;
    pickTime(own?.timeMinutes ?? me.defaultReminderMinutes ?? 9 * 60, (minutes) => {
      setTaskReminder(db, { taskId: row.id, memberId: me.id, minutes, now: new Date() });
      ensureNotificationPermission().catch(() => undefined);
    });
  };

  const saveManual = (minutes: number) => {
    if (!me) return;
    const now = new Date();
    const memberId = completedBy(db, row.id, me.id);
    setManual(false);
    cost.confirm(row, memberId, (paid) => {
      completeTask(db, {
        taskId: row.id,
        memberId,
        today: toISODate(now),
        now,
        minutes,
        cost: paid,
      });
      router.back();
    });
  };

  const remove = () =>
    Alert.alert('Eliminar tarea', `¿Eliminar «${row.title}»? Su historial se conserva.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => {
          deleteTask(db, row.id, new Date());
          router.back();
        },
      },
    ]);

  return (
    <TaskForm
      initial={{
        title: row.title,
        roomId: row.roomId,
        frequencyDays: row.frequencyDays,
        intensity: row.intensity as 1 | 2 | 3,
        oneOff: row.oneOff === true,
        date: row.oneOff ? row.pinnedDate : null,
        afterTaskId: view?.afterTaskId ?? null,
        afterDays: view?.afterTaskId ? view.afterDays : 1,
        recurrence: row.recurrence ?? null,
        steps: steps.map((st) => ({ id: st.id, title: st.title })),
      }}
      rooms={rooms}
      chainOptions={chainOptionsFor(views, row.id)}
      submitLabel="Guardar cambios"
      onSubmit={({ date, afterTaskId, afterDays, recurrence, steps: drafts, ...rest }) => {
        // La fecha solo se toca si cambia (cambiarla quita el aplazamiento).
        const changed = rest.oneOff && date !== (row.oneOff ? row.pinnedDate : null);
        // La cadena, igual: solo si cambia la tarea anterior o la espera.
        const before = view?.afterTaskId ?? null;
        const chainChanged =
          afterTaskId !== before || (afterTaskId !== null && afterDays !== view?.afterDays);
        const after = afterTaskId ? { taskId: afterTaskId, days: afterDays } : null;
        updateTask(
          db,
          row.id,
          {
            ...rest,
            ...(changed ? { date } : {}),
            ...(chainChanged ? { after } : {}),
            // Los días concretos, solo si cambian (cambiarlos quita el aplazamiento).
            ...(recurrence !== (row.recurrence ?? null) ? { recurrence } : {}),
          },
          new Date(),
        );
        setTaskSteps(db, row.id, drafts, new Date());
        router.back();
      }}
      extra={
        <View style={{ gap: spacing.md }}>
          {view && (
            <Text style={{ fontSize: 13, color: colors.inkMuted }}>
              {view.afterTitle
                ? view.waiting
                  ? `Espera a que alguien haga «${view.afterTitle}»; después tocará ${waitLabel(view.afterDays)}.`
                  : `${view.doneTodayId ? 'Hecha hoy. ' : ''}Toca ${formatRelativeDay(view.due, today)}: ${afterLabel(view.afterDays, view.afterTitle)}.`
                : view.oneOff
                  ? view.doneTodayId
                    ? 'Hecha hoy: mañana desaparece.'
                    : row.pinnedDate
                      ? `Una vez, ${formatRelativeDay(view.due, today)}. Al hacerla, desaparece.`
                      : 'Una vez, sin fecha: toca cada día hasta hacerla.'
                  : `${
                      view.lastDone
                        ? `Última vez: ${formatRelativeDay(view.lastDone, today)}. `
                        : 'Aún no se ha hecho. '
                    }Próxima: ${formatRelativeDay(view.due, today)}.`}
            </Text>
          )}
          <StepsChecklist taskId={row.id} />
          {next.length > 0 && (
            <Text style={{ fontSize: 13, color: colors.inkMuted }}>
              Al hacerla: {next.map((n) => `«${n.title}» ${waitLabel(n.afterDays)}`).join(', ')}.
            </Text>
          )}
          <Card style={{ gap: spacing.sm }}>
            <FieldLabel>Calendario</FieldLabel>
            <Text style={{ fontSize: 14, color: colors.ink }}>
              {row.pinnedDate
                ? `Planificada ${formatRelativeDay(row.pinnedDate, today)}${
                    row.pinnedMinutes !== null ? ` a las ${formatTime(row.pinnedMinutes)}` : ''
                  }.`
                : 'Fija un día y una hora para la próxima vez.'}
            </Text>
            <Button
              label={row.pinnedDate ? 'Cambiar planificación' : 'Planificar'}
              variant="secondary"
              onPress={() => router.push({ pathname: '/planificar', params: { task: row.id } })}
            />
          </Card>
          {me && (
            <ShareCard
              task={row}
              doneToday={view?.doneTodayId != null}
              meId={me.id}
              onDone={() => router.back()}
            />
          )}
          {isShoppingTask(row.title) && (
            <Card style={{ gap: spacing.sm }}>
              <FieldLabel>Lista de la compra</FieldLabel>
              <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                La lista está en Bring!. Al terminar, marca la tarea como hecha: se pide lo que
                costó y cuenta para el saldo del mes.
              </Text>
              <Button label="Abrir Bring!" variant="secondary" onPress={() => void openBring()} />
              <Button
                label="Gastos del hogar"
                variant="secondary"
                onPress={() => router.push('/gastos')}
              />
            </Card>
          )}
          {me && (
            <RequestCard
              task={row}
              openToAll={row.openToAll === true}
              doneToday={view?.doneTodayId != null}
              meId={me.id}
              today={today}
            />
          )}
          <Card style={{ gap: spacing.sm }}>
            <FieldLabel>Aviso diario</FieldLabel>
            <Text style={{ fontSize: 14, color: colors.ink }}>{reminderText}</Text>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Button
                label={own ? 'Cambiar hora' : 'Elegir hora'}
                variant="secondary"
                style={{ flex: 1 }}
                onPress={chooseTime}
              />
              {own && me && (
                <Button
                  label="Quitar"
                  variant="secondary"
                  style={{ flex: 1 }}
                  onPress={() =>
                    setTaskReminder(db, {
                      taskId: row.id,
                      memberId: me.id,
                      minutes: null,
                      now: new Date(),
                    })
                  }
                />
              )}
            </View>
          </Card>
          <Card style={{ gap: spacing.sm }}>
            <FieldLabel>Tiempo</FieldLabel>
            <Text style={{ fontSize: 14, color: colors.ink }}>
              Estimado ~{row.estMinutes} min. Se ajusta con lo que midas.
            </Text>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Button
                label="Cronometrar"
                variant="secondary"
                style={{ flex: 1 }}
                onPress={() => me && beginTimer(row.id, me.id)}
              />
              <Button
                label="Hecha, con tiempo…"
                variant="secondary"
                style={{ flex: 1 }}
                onPress={() => setManual(true)}
              />
            </View>
          </Card>
          <Button label="Eliminar tarea" variant="danger" onPress={remove} />
          <MinutesSheet
            title={manual ? row.title : null}
            kicker="Marcar hecha · ¿cuánto ha llevado?"
            initial={row.estMinutes}
            saveLabel="Guardar y marcar hecha"
            onSave={saveManual}
            onClose={() => setManual(false)}
          />
          {cost.sheet}
        </View>
      }
    />
  );
}
