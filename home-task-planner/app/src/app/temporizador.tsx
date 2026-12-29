import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { clearTimer, pauseTimer, resumeTimer, startTimer } from '@/db/habitsRepo';
import { splitByAssignee, todayLists } from '@/db/views';
import { ListGroup, ListRow } from '@/ui/ListGroup';
import { useActiveTimer, useMascotOn, useMe, useMembers, useTaskViews } from '@/db/hooks';
import { completeTask } from '@/db/repo';
import { formatRelativeDay, toISODate } from '@/domain/dates';
import { elapsedMs, formatClock, minutesFromMs } from '@/domain/timer';
import { useNow } from '@/lib/useNow';
import { useToday } from '@/lib/useToday';
import { Toggle } from '@/ui/Toggle';
import { AliveMascot } from '@/ui/AliveMascot';
import { useChainGuard } from '@/ui/ChainSheet';
import { celebrate } from '@/ui/celebrations';
import { Button, Card, EmptyState } from '@/ui/components';
import { MinutesSheet } from '@/ui/MinutesSheet';
import { StepsChecklist } from '@/ui/StepsChecklist';
import { TimerRing } from '@/ui/TimerRing';
import { useCostPrompt } from '@/ui/useCostPrompt';
import { colors, fonts, spacing, heading } from '@/ui/theme';
import { TipCard } from '@/ui/TipCard';
import { useTip } from '@/ui/useTip';
import { alertSheet } from '@/ui/confirm';

const INTENSITY = { 1: 'intensidad baja', 2: 'intensidad media', 3: 'intensidad alta' } as const;

type Finished = { title: string; minutes: number; taskId: string };

export default function TemporizadorScreen() {
  const today = useToday();
  const timer = useActiveTimer();
  const { views } = useTaskViews(today);
  const running = timer !== null && timer.pausedAt === null;
  const now = useNow();
  const [confirming, setConfirming] = useState<number | null>(null);
  const [finished, setFinished] = useState<Finished | null>(null);
  const [together, setTogether] = useState(false);
  const shared = useMembers().length > 1;
  const me = useMe();
  const cost = useCostPrompt();
  const chain = useChainGuard(views);
  const mascot = useMascotOn();
  const tip = useTip('temporizador');

  if (finished) {
    const view = views.find((v) => v.id === finished.taskId);
    return (
      <View style={styles.screen}>
        <Card style={styles.done}>
          {mascot && (
            <View style={{ alignItems: 'center' }}>
              <AliveMascot expression="celebrate" size={96} />
            </View>
          )}
          <Text style={styles.doneTitle}>¡Hecha en {finished.minutes} min!</Text>
          <Text style={styles.doneBody}>«{finished.title}» queda registrada.</Text>
          {view && (
            <Text style={styles.doneBody}>
              Próxima vez: {formatRelativeDay(view.due, today)} · ahora se estima en ~
              {view.estMinutes} min
            </Text>
          )}
        </Card>
        <Button label="Volver" onPress={() => router.back()} />
      </View>
    );
  }

  if (!timer) {
    // Desde el acceso del icono (0.94, QC3): elegir qué cronometrar entre lo mío de hoy.
    const pending = me
      ? (() => {
          const l = todayLists(views);
          return splitByAssignee([...l.overdue, ...l.today], shared ? me.id : null).mine.slice(
            0,
            8,
          );
        })()
      : [];
    return (
      <ScrollView contentContainerStyle={styles.screen}>
        {pending.length === 0 ? (
          <EmptyState
            title="Sin temporizador"
            body="Empieza uno desde el cronómetro de cualquier tarea en Hoy o en su detalle."
          />
        ) : (
          <ListGroup title="¿Qué vas a cronometrar?">
            {pending.map((v) => (
              <ListRow
                key={v.id}
                label={v.title}
                value={`~${v.estMinutes} min`}
                onPress={() =>
                  me && startTimer(db, { memberId: me.id, taskId: v.id, now: new Date() })
                }
              />
            ))}
          </ListGroup>
        )}
        <Button label="Volver" variant="secondary" onPress={() => router.back()} />
      </ScrollView>
    );
  }

  const task = views.find((v) => v.id === timer.taskId);
  const ms = elapsedMs(timer, now);

  const save = (minutes: number) => {
    setConfirming(null);
    // Encadenada cuya anterior no se ha hecho (0.82): pregunta antes, como en Hoy.
    if (!task) return record(minutes);
    chain.guard(
      task,
      () => record(minutes),
      (previous) => {
        const at = new Date();
        completeTask(db, {
          taskId: previous.id,
          memberId: timer.memberId,
          today: toISODate(at),
          now: at,
        });
        record(minutes);
      },
    );
  };

  const record = (minutes: number) => {
    const { taskId, memberId } = timer;
    // Una compra pide antes lo que costó (HU6.8).
    cost.confirm({ title: task?.title ?? '' }, memberId, (paid) => {
      const at = new Date();
      completeTask(db, {
        taskId,
        memberId,
        today: toISODate(at),
        now: at,
        minutes,
        together,
        cost: paid,
      });
      clearTimer(db);
      celebrate('done');
      setFinished({ title: task?.title ?? 'La tarea', minutes, taskId });
    });
  };

  const discard = () =>
    alertSheet('Descartar temporizador', 'El tiempo no se guardará y la tarea no se marcará.', [
      { text: 'Seguir', style: 'cancel' },
      {
        text: 'Descartar',
        style: 'destructive',
        onPress: () => {
          clearTimer(db);
          router.back();
        },
      },
    ]);

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.screenContent}>
      {tip.show && (
        <TipCard
          mascot={mascot}
          title="Mide lo que tardas"
          body="Al terminar, la estimación de la tarea se ajusta a lo que tardas de verdad. Puedes salir de la app: el tiempo sigue contando."
          onDismiss={tip.dismiss}
        />
      )}
      <View style={{ gap: spacing.xs }}>
        {task && (
          <Text style={styles.kicker}>
            {task.roomName} · {INTENSITY[task.intensity]}
          </Text>
        )}
        <Text style={styles.title}>{task?.title ?? 'Tarea'}</Text>
        {task?.note ? <Text style={styles.note}>{task.note}</Text> : null}
      </View>

      <Card style={styles.clockCard}>
        <TimerRing elapsedMs={ms} estMinutes={task?.estMinutes ?? 0}>
          <Text
            accessibilityRole="timer"
            accessibilityLabel={`Tiempo: ${formatClock(ms)}`}
            style={[styles.clock, !running && { color: colors.textSecondary }]}
          >
            {formatClock(ms)}
          </Text>
          <Text style={styles.ref}>{running ? 'En marcha' : 'En pausa'}</Text>
        </TimerRing>
        {task && <Text style={styles.ref}>Estimado ~{task.estMinutes} min</Text>}
        <Text style={styles.hint}>Sigue contando aunque cierres la app.</Text>
      </Card>

      {shared && task?.mode !== 'joint' && (
        <View style={styles.together}>
          <Text style={styles.togetherLabel}>La hacemos a la vez</Text>
          <Toggle
            accessibilityLabel="La hacemos a la vez"
            value={together}
            onValueChange={setTogether}
          />
        </View>
      )}

      <View style={{ gap: spacing.md }}>
        <View style={styles.buttons}>
          <Button
            label={running ? 'Pausar' : 'Reanudar'}
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => (running ? pauseTimer(db, new Date()) : resumeTimer(db, new Date()))}
          />
          <Button
            label="Terminar"
            style={{ flex: 1 }}
            onPress={() => setConfirming(minutesFromMs(elapsedMs(timer, Date.now())))}
          />
        </View>
        <Button label="Descartar" variant="danger" onPress={discard} />
      </View>

      <StepsChecklist taskId={timer.taskId} />

      <MinutesSheet
        title={confirming !== null ? (task?.title ?? 'Tarea') : null}
        kicker="¿Cuánto ha llevado?"
        initial={confirming ?? 1}
        saveLabel="Guardar y marcar hecha"
        onSave={save}
        onClose={() => setConfirming(null)}
      />
      {cost.sheet}
      {chain.element}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  note: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.warningText,
    backgroundColor: colors.warningSoft,
    borderRadius: 12,
    padding: 10,
    marginTop: 4,
  },
  screen: { flex: 1, padding: spacing.xl, gap: spacing.xl, backgroundColor: colors.background },
  scroll: { flex: 1, backgroundColor: colors.background },
  screenContent: { padding: spacing.xl, gap: spacing.xl, paddingBottom: 60 },
  kicker: { fontSize: 13, color: colors.textSecondary },
  title: { fontSize: heading(26), fontFamily: fonts.heading, color: colors.ink },
  clockCard: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl },
  clock: {
    fontSize: 52,
    fontWeight: '700',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  ref: { fontSize: 15, color: colors.inkMuted },
  hint: { fontSize: 12, color: colors.textSecondary },
  buttons: { flexDirection: 'row', gap: spacing.md },
  done: { gap: spacing.sm, backgroundColor: colors.primarySoft },
  together: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  togetherLabel: { fontSize: 15, fontWeight: '600', color: colors.ink },
  doneTitle: { fontSize: heading(24), fontFamily: fonts.heading, color: colors.primaryDark },
  doneBody: { fontSize: 14, color: colors.inkMuted },
});
