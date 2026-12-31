import { eligibleText } from '@/domain/eligible';
import { eq } from 'drizzle-orm';
import { MUTED_TASKS_KEY, parseMuted, toggleMuted } from '@/domain/mutedTasks';
import { setLocal } from '@/db/personalRepo';
import { seasonLabel, seasonReturn } from '@/domain/season';
import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AccessibilityInfo, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { assignWhy, assignWhyText } from '@/db/assignWhy';
import { CATEGORIES, categoryLabel, isCategory } from '@/domain/categories';
import { CategorySheet } from '@/ui/CategorySheet';
import { db } from '@/db/client';
import { realIntervalOf } from '@/db/realFrequency';
import { realLabel, realValue } from '@/domain/realFrequency';
import { frequencyLabel } from '@/domain/schedule';
import { setTaskReminder } from '@/db/habitsRepo';
import {
  useAppliances,
  useLocalSetting,
  useMascotOn,
  useMe,
  useMembers,
  useReminders,
  useRoutineViews,
  useTaskSteps,
  useTaskViews,
} from '@/db/hooks';
import { completedBy } from '@/db/offline';
import {
  completeTask,
  measuredMinutes,
  postponeTask,
  setPostponedUntil,
  setTaskCategory,
  setTaskMinutes,
  setTaskPaused,
  setTaskNote,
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
import { Button, Card, Disclosure, EmptyState, FieldLabel } from '@/ui/components';
import { alertSheet } from '@/ui/confirm';
import { ListGroup, ListRow } from '@/ui/ListGroup';
import { doneByLabel } from '@/domain/whoDid';
import { MinutesSheet } from '@/ui/MinutesSheet';
import { NoteSheet } from '@/ui/NoteSheet';
import { celebrate } from '@/ui/celebrations';
import { DoneEditor } from '@/ui/DoneEditor';
import { saveDone } from '@/ui/useWhoDid';
import { pickTime } from '@/ui/pickTime';
import { PostponeSheet } from '@/ui/PostponeSheet';
import { RequestCard } from '@/ui/RequestCard';
import { ShareCard } from '@/ui/ShareCard';
import { StepsChecklist } from '@/ui/StepsChecklist';
import { GuideSheet } from '@/ui/GuideSheet';
import { setTaskSteps } from '@/db/steps';
import { MAX_STEP_LENGTH } from '@/domain/steps';
import {
  GUIDE_HINTS_OFF_KEY,
  GUIDES_SEEN_KEY,
  guideAsSteps,
  guideFor,
  markSeen,
  showGuideHint,
} from '@/domain/taskGuides';
import { useCostPrompt } from '@/ui/useCostPrompt';
import { afterLabel, taskMeta, waitLabel } from '@/ui/TaskRow';
import { colors, fonts, radius, spacing, heading } from '@/ui/theme';
import { useChainGuard } from '@/ui/ChainSheet';
import { TaskOrderSection } from '@/ui/TaskOrder';

/**
 * Ficha de una tarea (espec. HU14.6, 0.31): arriba lo que se hace con ella (hecha,
 * cronometrar, aplazar, planificar) y sus pasos; el aviso, las peticiones y compartir, en
 * «Más». «Editar» abre el formulario (`tarea/editar`).
 *
 * Es la pantalla `tarea/[id]` y, en pantallas anchas (0.91, PA1), el panel de la derecha de Hoy,
 * Casa y Calendario: entonces `embedded` pone «Editar» dentro y `onClose` hace de «volver».
 */
export function TaskDetail({
  id,
  embedded = false,
  onClose,
}: {
  id: string;
  embedded?: boolean;
  onClose?: () => void;
}) {
  const back = onClose ?? (() => router.back());
  const today = useToday();
  const { views } = useTaskViews(today);
  const routines = useRoutineViews(today, views);
  const reminders = useReminders();
  const people = useMembers();
  const me = useMe();
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const mascot = useMascotOn();
  const [manual, setManual] = useState(false);
  // Duración estimada (0.93, DE1–DE3): se cambia a mano y vale hasta que se cronometre.
  const [editingMinutes, setEditingMinutes] = useState(false);
  const [postponing, setPostponing] = useState(false);
  const [more, setMore] = useState(false);
  const [pickingCategory, setPickingCategory] = useState(false);
  const [noting, setNoting] = useState(false);
  const cost = useCostPrompt();
  // Encadenada cuya anterior no se ha hecho (0.80, EN1): pregunta antes de marcarla.
  const chain = useChainGuard(views);
  const view = views.find((v) => v.id === id);
  const next = chainedAfter(views, id);
  const mutedRaw = useLocalSetting(MUTED_TASKS_KEY);
  // Guías de tareas (0.105, lienzo 45): botón «¿Cómo se hace?» y aviso la primera vez.
  const [guiding, setGuiding] = useState(false);
  const guidesSeen = useLocalSetting(GUIDES_SEEN_KEY);
  const hintsOff = useLocalSetting(GUIDE_HINTS_OFF_KEY) === '1';
  const steps = useTaskSteps(id);
  const row = db.select().from(tasks).where(eq(tasks.id, id)).get();
  // Frecuencia real (0.98, FR): solo se enseña; el cambio se propone en Hoy.
  const real = useMemo(() => realIntervalOf(db, id), [views, id]);
  // Mantenimiento (0.98, MA): de qué aparato es.
  const appliance = useAppliances().find((a) => row?.applianceId && a.id === row.applianceId);

  if (row?.deletedAt) {
    return (
      <View style={styles.content}>
        <EmptyState
          mascot={mascot ? 'surprised' : null}
          title="Tarea eliminada"
          body="Su historial se conserva en el calendario y las estadísticas."
          actions={[{ label: 'Volver', onPress: back }]}
        />
      </View>
    );
  }
  if (!row) return null;

  const muted = parseMuted(mutedRaw).includes(row.id);
  const done = view?.doneTodayId != null;
  const guide = guideFor(row.title);
  const guideHint = showGuideHint({
    guide,
    mine: !!me && view?.assignedMemberId === me.id,
    done,
    seenRaw: guidesSeen,
    hintsOff,
  });
  const openGuide = () => {
    if (!guide) return;
    setLocal(db, GUIDES_SEEN_KEY, markSeen(guidesSeen, guide.id));
    setGuiding(true);
  };
  // En las de toda la casa, la ficha y la hoja hablan del total (0.93, DE3 A).
  const totalMinutes = view?.estMinutes ?? row.estMinutes;
  const measured = measuredMinutes(db, row.id);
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
        ? 'La hacéis en común.'
        : view.openToAll
          ? 'La hace quien pueda.'
          : view.assignedMemberId
            ? [
                `Le toca a ${view.assignedMemberId === me?.id ? 'ti' : (people.find((p) => p.id === view.assignedMemberId)?.name ?? 'alguien')}.`,
                view.mode === 'rotating'
                  ? eligibleText(view.eligibleMemberIds, people, false)
                  : null,
              ]
                .filter(Boolean)
                .join(' ')
            : // Quién puede hacerla (0.101, SB6.2): si no está nadie de esas personas, se avisa.
              view.mode === 'rotating'
              ? eligibleText(view.eligibleMemberIds, people, true)
              : null
      : null;
  // «Por qué le toca» (0.84, RA7).
  const why =
    who && view && !done && view.mode === 'rotating' && view.assignedMemberId
      ? assignWhy(db, view.id, today)
      : null;
  const whyText = why ? assignWhyText(why, view?.assignedMemberId === me?.id) : null;

  const status = !view
    ? null
    : view.paused
      ? 'En pausa: no toca ni cuenta en el reparto hasta que la reactives.'
      : view.offSeason && view.season
        ? `Fuera de temporada (${seasonLabel(view.season)}): ${seasonReturn(today, view.season)}.`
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

  /** Marca con `go`, o pregunta antes si es una encadenada que espera (0.80; «juntos», 0.82). */
  const guarded = (go: () => void) => {
    if (!me || !view) return go();
    chain.guard(view, go, (previous) => {
      const now = new Date();
      completeTask(db, {
        taskId: previous.id,
        memberId: completedBy(db, previous.id, me.id),
        today: toISODate(now),
        now,
      });
      go();
    });
  };
  const complete = (minutes?: number) => {
    if (!me) return;
    guarded(() => markDone(minutes));
  };
  const markDone = (minutes?: number) => {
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
      {embedded ? (
        <View style={styles.paneTop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Editar la tarea"
            onPress={edit}
            hitSlop={8}
            style={styles.editBtn}
          >
            <Text style={styles.editText}>Editar</Text>
          </Pressable>
        </View>
      ) : (
        <Stack.Screen
          options={{
            headerRight: () => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Editar la tarea"
                onPress={edit}
                hitSlop={8}
                style={styles.editBtn}
              >
                <Text style={styles.editText}>Editar</Text>
              </Pressable>
            ),
          }}
        />
      )}
      <View style={{ gap: spacing.xs }}>
        <Text accessibilityRole="header" style={[styles.title, done && styles.titleDone]}>
          {row.title}
        </Text>
        {view && <Text style={styles.meta}>{taskMeta(view)}</Text>}
        {view && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Tipo de tarea: ${view.category ? categoryLabel(view.category) : 'sin tipo'}. Toca para cambiarlo`}
            onPress={() => setPickingCategory(true)}
            hitSlop={6}
            style={styles.category}
          >
            <Text style={styles.categoryText}>
              {view.category
                ? `${CATEGORIES.find((c) => c.id === view.category)?.emoji ?? ''} ${categoryLabel(view.category)}`
                : 'Sin tipo · elegir'}
            </Text>
          </Pressable>
        )}
        {guide && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`¿Cómo se hace? Guía de «${row.title}»`}
            onPress={openGuide}
            hitSlop={6}
            style={styles.category}
          >
            <Text style={styles.categoryText}>ⓘ ¿Cómo se hace?</Text>
          </Pressable>
        )}
        {guideHint && (
          <View style={styles.hint}>
            <Text style={styles.hintTitle}>¿Primera vez con esta tarea?</Text>
            <Text style={styles.hintText}>Hay una guía corta con los pasos y un vídeo.</Text>
            <View style={styles.hintActions}>
              <Pressable accessibilityRole="button" onPress={openGuide} hitSlop={8}>
                <Text style={styles.hintLink}>Ver guía</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setLocal(db, GUIDE_HINTS_OFF_KEY, '1')}
                hitSlop={8}
              >
                <Text style={styles.hintMuted}>No volver a mostrar</Text>
              </Pressable>
            </View>
          </View>
        )}
        {row.note?.trim() ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Nota: ${row.note.trim()}. Toca para cambiarla`}
            onPress={() => setNoting(true)}
            style={styles.note}
          >
            <Ionicons name="document-text-outline" size={18} color={colors.warningText} />
            <Text style={styles.noteText}>{row.note.trim()}</Text>
          </Pressable>
        ) : null}
        {status && <Text style={styles.status}>{status}</Text>}
        {who && <Text style={styles.status}>{who}</Text>}
        {whyText && <Text style={styles.why}>{whyText}</Text>}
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
          // «Hecha» grande; Aplazar y Cronometrar como iconos al lado (0.61).
          <View style={styles.actions}>
            <Button label="Hecha" onPress={() => complete()} style={{ flex: 1 }} />
            <SquareAction icon="time-outline" label="Aplazar" onPress={() => setPostponing(true)} />
            <SquareAction
              icon="stopwatch-outline"
              label="Cronometrar"
              onPress={() => me && beginTimer(row.id, me.id)}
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

      <StepsChecklist taskId={row.id} onFinish={done ? undefined : () => complete()} />
      {next.length > 0 && (
        <Text style={styles.status}>
          Al hacerla: {next.map((n) => `«${n.title}» ${waitLabel(n.afterDays)}`).join(', ')}.
        </Text>
      )}

      <ListGroup>
        <ListRow
          label="Calendario"
          value={
            row.pinnedDate
              ? `${formatRelativeDay(row.pinnedDate, today)}${
                  row.pinnedMinutes !== null ? `, ${formatTime(row.pinnedMinutes)}` : ''
                }`
              : 'Sin fijar'
          }
          onPress={() => router.push({ pathname: '/planificar', params: { task: row.id } })}
        />
        <ListRow
          label="Aviso diario"
          value={
            routine
              ? `Con «${routine.name}»`
              : own
                ? formatTime(own.timeMinutes)
                : me?.defaultReminderMinutes != null
                  ? `${formatTime(me.defaultReminderMinutes)} (por defecto)`
                  : 'Sin aviso'
          }
          onPress={() =>
            own && me
              ? alertSheet('Aviso diario', reminderText, [
                  { text: 'Cancelar', style: 'cancel' },
                  {
                    text: 'Quitar aviso',
                    style: 'destructive',
                    onPress: () =>
                      setTaskReminder(db, {
                        taskId: row.id,
                        memberId: me.id,
                        minutes: null,
                        now: new Date(),
                      }),
                  },
                  { text: 'Cambiar hora', onPress: chooseTime },
                ])
              : chooseTime()
          }
        />
        {/* Frecuencia real (0.99.1): una fila más, con la explicación al tocarla. */}
        {real !== null && Math.abs(real - row.frequencyDays) / row.frequencyDays >= 0.3 && (
          <ListRow
            label="Frecuencia real"
            value={realValue(real)}
            onPress={() =>
              alertSheet(
                'Frecuencia real',
                `La tarea está puesta como «${frequencyLabel(row.frequencyDays).toLowerCase()}», pero las últimas veces la habéis hecho ${realLabel(real).replace('Lo hacéis ', '')}. Si ese es vuestro ritmo, cambia la frecuencia y el reparto se ajusta.`,
                [
                  { text: 'Dejarla así', style: 'cancel' },
                  { text: 'Cambiar frecuencia', onPress: edit },
                ],
              )
            }
          />
        )}
        {appliance && (
          <ListRow
            label="Aparato"
            value={appliance.name}
            onPress={() => router.push({ pathname: '/aparato', params: { id: appliance.id } })}
          />
        )}
        <ListRow
          label="Duración estimada"
          value={`~${totalMinutes} min`}
          onPress={() => setEditingMinutes(true)}
        />
        {!done && (
          <ListRow
            label="Hecha, con tiempo…"
            value={`~${totalMinutes} min`}
            onPress={() => setManual(true)}
          />
        )}
        <ListRow
          label="Nota"
          value={row.note?.trim() ? 'Cambiar' : 'Añadir'}
          onPress={() => setNoting(true)}
        />
        {/* Silenciar (0.95, QD3): solo los avisos de este móvil. */}
        <ListRow
          label="Avisos de esta tarea"
          value={muted ? 'Apagados en este móvil' : 'Activados'}
          onPress={() => {
            setLocal(db, MUTED_TASKS_KEY, toggleMuted(mutedRaw, row.id, !muted));
            AccessibilityInfo.announceForAccessibility(
              muted
                ? 'Avisos de esta tarea activados'
                : 'Avisos de esta tarea apagados en este móvil',
            );
          }}
        />
        {/* Pausar sin fecha (0.94, QC1): no toca ni cuenta hasta reactivarla. */}
        <ListRow
          label={row.pausedAt ? 'Reactivar' : 'Pausar'}
          value={row.pausedAt ? 'En pausa' : 'Hasta que la reactives'}
          onPress={() => {
            setTaskPaused(db, row.id, !row.pausedAt, today, new Date());
            AccessibilityInfo.announceForAccessibility(
              row.pausedAt ? `${row.title}: reactivada` : `${row.title}: en pausa`,
            );
          }}
        />
        {isShoppingTask(row.title) && (
          <ListRow label="Lista de la compra" value="Bring!" onPress={() => void openBring()} />
        )}
        {isShoppingTask(row.title) && (
          <ListRow label="Gastos del hogar" onPress={() => router.push('/gastos')} />
        )}
      </ListGroup>
      <Text style={styles.small}>
        {estimateLabel(totalMinutes, measured.length, !!row.estManualAt)}
        {routine ? ` ${reminderText}` : ''}
      </Text>

      {/* Orden lógico (0.105, lienzo 49.1): no en las puntuales ya hechas ni en las eliminadas. */}
      <TaskOrderSection taskId={row.id} tasks={views} />

      <Disclosure
        title="Más"
        summary="Pedírsela a alguien y compartir"
        open={more}
        onToggle={() => setMore((m) => !m)}
      >
        <View style={{ gap: spacing.md }}>
          {me && (
            <RequestCard
              task={row}
              openToAll={row.openToAll === true}
              doneToday={done}
              lastDone={view?.lastDone ?? null}
              meId={me.id}
              today={today}
            />
          )}
          {me && (
            <ShareCard task={row} doneToday={done} meId={me.id} onDone={back} guard={guarded} />
          )}
        </View>
      </Disclosure>

      <CategorySheet
        visible={pickingCategory}
        title={row.title}
        chosen={isCategory(row.category) ? row.category : null}
        onClose={() => setPickingCategory(false)}
        onPick={(value) => {
          setTaskCategory(db, row.id, value, new Date());
          setPickingCategory(false);
        }}
      />
      {guide && (
        <GuideSheet
          visible={guiding}
          guide={guide}
          hasSteps={steps.length > 0}
          onClose={() => setGuiding(false)}
          onUseAsSteps={() => {
            setTaskSteps(
              db,
              row.id,
              guideAsSteps(guide, MAX_STEP_LENGTH).map((title) => ({ id: null, title })),
              new Date(),
            );
            setGuiding(false);
          }}
        />
      )}
      <NoteSheet
        visible={noting}
        title={row.title}
        initial={row.note?.trim() ? row.note : null}
        onClose={() => setNoting(false)}
        onSave={(note) => {
          setTaskNote(db, row.id, note, new Date());
          setNoting(false);
        }}
      />
      <MinutesSheet
        title={editingMinutes ? row.title : null}
        kicker="Duración estimada · para todo el hogar"
        initial={totalMinutes}
        help={
          row.wholeHouse
            ? 'La de toda la casa; se reparte entre las habitaciones. Cuenta en el reparto y vale hasta que la cronometres.'
            : 'Cuenta en el reparto y en lo que falta de hoy. Vale hasta la próxima vez que la cronometres.'
        }
        extra={
          row.estManualAt
            ? {
                label: 'Que se calcule sola',
                onPress: () => {
                  setTaskMinutes(db, row.id, null, new Date());
                  setEditingMinutes(false);
                },
              }
            : null
        }
        onSave={(minutes) => {
          setTaskMinutes(db, row.id, minutes, new Date());
          setEditingMinutes(false);
        }}
        onClose={() => setEditingMinutes(false)}
      />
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
      {chain.element}
    </ScrollView>
  );
}

/** Botón cuadrado con icono (Aplazar, Cronometrar), al lado de «Hecha». */
function SquareAction({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.square, pressed && { opacity: 0.7 }]}
    >
      <Ionicons name={icon} size={22} color={colors.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl * 2 },
  note: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
    backgroundColor: colors.warningSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.xs,
  },
  noteText: { flex: 1, fontSize: 14, lineHeight: 20, color: colors.warningText },
  actions: { flexDirection: 'row', gap: spacing.sm, alignItems: 'stretch' },
  square: {
    width: 52,
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm },
  paneTop: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: -spacing.md },
  editText: { fontSize: 15, fontWeight: '700', color: colors.primary },
  title: { fontSize: heading(24), fontFamily: fonts.heading, color: colors.ink },
  titleDone: { color: colors.textSecondary, textDecorationLine: 'line-through' },
  meta: { fontSize: 14, color: colors.textSecondary },
  status: { fontSize: 14, color: colors.inkMuted, lineHeight: 20 },
  why: { fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  category: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    backgroundColor: colors.primarySoft,
  },
  hint: {
    backgroundColor: colors.warningSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 2,
    marginTop: spacing.xs,
  },
  hintTitle: { fontSize: 14, fontWeight: '700', color: colors.ink },
  hintText: { fontSize: 14, lineHeight: 20, color: colors.ink },
  hintActions: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.xs },
  hintLink: { fontSize: 14, fontWeight: '700', color: colors.primaryDark },
  hintMuted: { fontSize: 14, fontWeight: '600', color: colors.textSecondary },
  categoryText: { fontSize: 13, fontWeight: '700', color: colors.primaryDark },
  body: { fontSize: 14, color: colors.ink },
  small: { fontSize: 13, color: colors.textSecondary },
  pair: { flexDirection: 'row', gap: spacing.sm, borderRadius: radius.md },
});
