import { eq } from 'drizzle-orm';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { setTaskReminder } from '@/db/habitsRepo';
import {
  useMascotOn,
  useMe,
  useMembers,
  useReminders,
  useRoutineViews,
  useTaskViews,
} from '@/db/hooks';
import { completedBy } from '@/db/offline';
import {
  completeTask,
  measuredMinutes,
  postponeTask,
  setPostponedUntil,
  undoCompletion,
} from '@/db/repo';
import { completions, tasks } from '@/db/schema';
import { chainedAfter } from '@/domain/chains';
import { formatRelativeDay, toISODate, type ISODate } from '@/domain/dates';
import { formatTime } from '@/domain/time';
import { estimateLabel } from '@/domain/typicalMinutes';
import { beginTimer } from '@/lib/timerActions';
import { hapticDone, hapticUndo } from '@/lib/haptics';
import { isShoppingTask, openBring } from '@/lib/bring';
import { useToday } from '@/lib/useToday';
import { ensureNotificationPermission } from '@/notifications/setup';
import { Button, Card, Disclosure, EmptyState, FieldLabel, IconButton } from '@/ui/components';
import { doneByLabel } from '@/domain/whoDid';
import { MinutesSheet } from '@/ui/MinutesSheet';
import { celebrate } from '@/ui/celebrations';
import { DoneEditor } from '@/ui/DoneEditor';
import { saveDone } from '@/ui/useWhoDid';
import { pickTime } from '@/ui/pickTime';
import { PostponeSheet } from '@/ui/PostponeSheet';
import { RequestCard } from '@/ui/RequestCard';
import { ShareCard } from '@/ui/ShareCard';
import { StepsChecklist } from '@/ui/StepsChecklist';
import { useCostPrompt } from '@/ui/useCostPrompt';
import { afterLabel, taskMeta, waitLabel } from '@/ui/TaskRow';
import { colors, fonts, radius, spacing } from '@/ui/theme';

/**
 * Ficha de una tarea (espec. HU14.6, 0.31): arriba lo que se hace con ella (hecha,
 * cronometrar, aplazar, planificar) y sus pasos; el aviso, las peticiones y compartir, en
 * «Más». «Editar» abre el formulario (`tarea/editar`).
 */
export default function FichaTarea() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const today = useToday();
  const { views } = useTaskViews(today);
  const routines = useRoutineViews(today, views);
  const reminders = useReminders();
  const people = useMembers();
  const me = useMe();
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const mascot = useMascotOn();
  const [manual, setManual] = useState(false);
  const [postponing, setPostponing] = useState(false);
  const [more, setMore] = useState(false);
  const cost = useCostPrompt();
  const view = views.find((v) => v.id === id);
  const next = chainedAfter(views, id);
  const row = db.select().from(tasks).where(eq(tasks.id, id)).get();

  if (row?.deletedAt) {
    return (
      <View style={styles.content}>
        <EmptyState
          mascot={mascot ? 'surprised' : null}
          title="Tarea eliminada"
          body="Su historial se conserva en el calendario y las estadísticas."
          actions={[{ label: 'Volver', onPress: () => router.back() }]}
        />
      </View>
    );
  }
  if (!row) return null;

  const done = view?.doneTodayId != null;
  const record = view?.doneTodayId
    ? db.select().from(completions).where(eq(completions.id, view.doneTodayId)).get()
    : undefined;
  const postponed = !done && row.postponedUntil != null && row.postponedUntil > today;
  const edit = () => router.push({ pathname: '/tarea/editar', params: { id: row.id } });
  const own = me ? reminders.find((r) => r.taskId === row.id && r.memberId === me.id) : undefined;
  const routine = routines.find(
    (r) => r.enabled && r.timeMinutes !== null && r.tasks.some((t) => t.id === row.id),
  );
  let reminderText = 'Sin aviso. Elige una hora o define una hora por defecto en Ajustes.';
  if (own) reminderText = `Cada día que toque, a las ${formatTime(own.timeMinutes)}.`;
  else if (me?.defaultReminderMinutes != null) {
    reminderText = `A tu hora por defecto: ${formatTime(me.defaultReminderMinutes)}.`;
  }
  if (routine) {
    reminderText = `Los días de «${routine.name}» avisa la rutina a las ${formatTime(routine.timeMinutes!)}. ${own ? `Los demás días, a las ${formatTime(own.timeMinutes)}.` : ''}`;
  }
  const shared = people.length > 1;
  const who =
    view && shared
      ? view.mode === 'joint'
        ? 'La hacéis juntos.'
        : view.openToAll
          ? 'La hace quien pueda.'
          : view.assignedMemberId
            ? `Le toca a ${view.assignedMemberId === me?.id ? 'ti' : (people.find((p) => p.id === view.assignedMemberId)?.name ?? 'alguien')}.`
            : null
      : null;

  const status = !view
    ? null
    : view.afterTitle
      ? view.waiting
        ? `Espera a que alguien haga «${view.afterTitle}»; después tocará ${waitLabel(view.afterDays)}.`
        : `${done ? 'Hecha hoy. ' : ''}Toca ${formatRelativeDay(view.due, today)}: ${afterLabel(view.afterDays, view.afterTitle)}.`
      : view.oneOff
        ? done
          ? 'Hecha hoy: mañana desaparece.'
          : row.pinnedDate
            ? `Una vez, ${formatRelativeDay(view.due, today)}. Al hacerla, desaparece.`
            : 'Una vez, sin fecha: toca cada día hasta hacerla.'
        : `${done ? 'Hecha hoy. ' : ''}${
            view.lastDone
              ? `Última vez: ${formatRelativeDay(view.lastDone, today)}. `
              : 'Aún no se ha hecho. '
          }Próxima: ${formatRelativeDay(view.due, today)}.`;

  const complete = (minutes?: number) => {
    if (!me) return;
    const memberId = completedBy(db, row.id, me.id);
    hapticDone();
    cost.confirm(row, memberId, (paid) => {
      const now = new Date();
      completeTask(db, {
        taskId: row.id,
        memberId,
        today: toISODate(now),
        now,
        cost: paid,
        ...(minutes !== undefined ? { minutes } : {}),
      });
      celebrate('done');
    });
  };
  const undo = () => {
    if (!view?.doneTodayId) return;
    hapticUndo();
    undoCompletion(db, view.doneTodayId, new Date());
  };
  const postpone = (until: ISODate) => {
    postponeTask(db, row.id, until, new Date());
    setPostponing(false);
  };
  const chooseTime = () => {
    if (!me) return;
    pickTime(own?.timeMinutes ?? me.defaultReminderMinutes ?? 9 * 60, (minutes) => {
      setTaskReminder(db, { taskId: row.id, memberId: me.id, minutes, now: new Date() });
      ensureNotificationPermission().catch(() => undefined);
    });
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <IconButton icon="create-outline" label="Editar la tarea" onPress={edit} />
          ),
        }}
      />
      <View style={{ gap: spacing.xs }}>
        <Text accessibilityRole="header" style={[styles.title, done && styles.titleDone]}>
          {row.title}
        </Text>
        {view && <Text style={styles.meta}>{taskMeta(view)}</Text>}
        {status && <Text style={styles.status}>{status}</Text>}
        {who && <Text style={styles.status}>{who}</Text>}
        {postponed && (
          <Text style={styles.status}>
            Aplazada hasta {formatRelativeDay(row.postponedUntil!, today)}: hasta entonces no sale
            en Hoy, sino en «Aplazadas».
          </Text>
        )}
        {done && shared && view && view.doneTodayBy.length > 0 && (
          <Text style={styles.status}>
            Hecha hoy por {doneByLabel(view.doneTodayBy, people, me?.id ?? null)}.
          </Text>
        )}
      </View>

      <View style={{ gap: spacing.sm }}>
        {done ? (
          <>
            <Button label="Deshacer «hecha»" variant="secondary" onPress={undo} />
            {view?.doneTodayId && record && (
              <Card style={{ gap: spacing.sm }}>
                <FieldLabel>Lo apuntado hoy</FieldLabel>
                <DoneEditor
                  key={`${record.id}:${record.minutes}:${view.doneTodayBy.join(',')}`}
                  people={people}
                  meId={me?.id ?? null}
                  saved={{ memberIds: view.doneTodayBy, minutes: record.minutes }}
                  notice={savedNotice}
                  onSave={(draft) => {
                    if (saveDone(record.id, draft)) setSavedNotice('Cambios guardados.');
                  }}
                />
              </Card>
            )}
          </>
        ) : (
          <Button label="Hecha" onPress={() => complete()} />
        )}
        {!done && (
          <View style={styles.pair}>
            <Button
              label="Cronometrar"
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => me && beginTimer(row.id, me.id)}
            />
            <Button
              label="Aplazar"
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => setPostponing(true)}
            />
          </View>
        )}
        {postponed && (
          <Button
            label="Quitar aplazamiento"
            variant="secondary"
            onPress={() => setPostponedUntil(db, row.id, null, new Date())}
          />
        )}
      </View>

      <StepsChecklist taskId={row.id} />
      {next.length > 0 && (
        <Text style={styles.status}>
          Al hacerla: {next.map((n) => `«${n.title}» ${waitLabel(n.afterDays)}`).join(', ')}.
        </Text>
      )}

      <Card style={{ gap: spacing.sm }}>
        <FieldLabel>Calendario</FieldLabel>
        <Text style={styles.body}>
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

      {isShoppingTask(row.title) && (
        <Card style={{ gap: spacing.sm }}>
          <FieldLabel>Lista de la compra</FieldLabel>
          <Text style={styles.small}>
            La lista está en Bring!. Al terminar, marca la tarea como hecha: se pide lo que costó y
            cuenta para el saldo del mes.
          </Text>
          <Button label="Abrir Bring!" variant="secondary" onPress={() => void openBring()} />
          <Button
            label="Gastos del hogar"
            variant="secondary"
            onPress={() => router.push('/gastos')}
          />
        </Card>
      )}

      <Disclosure
        title="Más"
        summary="Aviso, tiempo, pedir y compartir"
        open={more}
        onToggle={() => setMore((m) => !m)}
      >
        <View style={{ gap: spacing.md }}>
          <Card style={{ gap: spacing.sm }}>
            <FieldLabel>Aviso diario</FieldLabel>
            <Text style={styles.body}>{reminderText}</Text>
            <View style={styles.pair}>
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
            <Text style={styles.body}>
              {estimateLabel(row.estMinutes, measuredMinutes(db, row.id).length)}
            </Text>
            {!done && (
              <Button
                label="Hecha, con tiempo…"
                variant="secondary"
                onPress={() => setManual(true)}
              />
            )}
          </Card>
          {me && (
            <RequestCard
              task={row}
              openToAll={row.openToAll === true}
              doneToday={done}
              meId={me.id}
              today={today}
            />
          )}
          {me && (
            <ShareCard task={row} doneToday={done} meId={me.id} onDone={() => router.back()} />
          )}
        </View>
      </Disclosure>

      <Button label="Editar la tarea" variant="secondary" onPress={edit} />

      <MinutesSheet
        title={manual ? row.title : null}
        kicker="Marcar hecha · ¿cuánto ha llevado?"
        initial={row.estMinutes}
        saveLabel="Guardar y marcar hecha"
        onSave={(minutes) => {
          setManual(false);
          complete(minutes);
        }}
        onClose={() => setManual(false)}
      />
      <PostponeSheet
        title={postponing ? row.title : null}
        today={today}
        onPick={postpone}
        onClose={() => setPostponing(false)}
      />
      {cost.sheet}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, gap: spacing.lg, paddingBottom: spacing.xxl * 2 },
  title: { fontSize: 24, fontFamily: fonts.heading, color: colors.ink },
  titleDone: { color: colors.textSecondary, textDecorationLine: 'line-through' },
  meta: { fontSize: 14, color: colors.textSecondary },
  status: { fontSize: 14, color: colors.inkMuted, lineHeight: 20 },
  body: { fontSize: 14, color: colors.ink },
  small: { fontSize: 13, color: colors.textSecondary },
  pair: { flexDirection: 'row', gap: spacing.sm, borderRadius: radius.md },
});
