import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { db } from '@/db/client';
import {
  useAbsences,
  useLocalSetting,
  useMe,
  useMembers,
  usePurchases,
  useRequests,
  useRooms,
  useTaskViews,
  useStepProgress,
  useHistory,
  useMascotOn,
} from '@/db/hooks';
import { completedBy } from '@/db/offline';
import { setLocal } from '@/db/personalRepo';
import {
  groupToday,
  parseCollapsed,
  parseTodaySort,
  TODAY_COLLAPSED_KEY,
  TODAY_SORT_KEY,
  TODAY_SORTS,
  toggleCollapsed,
} from '@/db/todaySort';
import { covers, onVacation } from '@/domain/absences';
import { creditedMember, type PurchaseRow } from '@/db/expenses';
import {
  completeTask,
  postponeTask,
  setPostponedUntil,
  setPurchaseCost,
  undoCompletion,
} from '@/db/repo';
import { chainedAfter } from '@/domain/chains';
import { splitByAssignee, todayLists, type TaskView } from '@/db/views';
import { formatLongDate, formatRelativeDay, toISODate, type ISODate } from '@/domain/dates';
import { formatEuros, monthOf } from '@/domain/expenses';
import { achievementsData } from '@/db/achievementsData';
import { hapticUndo } from '@/lib/haptics';
import { beginTimer } from '@/lib/timerActions';
import { BRING_SHORTCUT_KEY, isShoppingTask, openBring } from '@/lib/bring';
import { useInbox } from '@/lib/useInbox';
import { useToday } from '@/lib/useToday';
import { Card, CollapsibleSection, EmptyState, ProgressBar } from '@/ui/components';
import { DoneCelebration } from '@/ui/DoneCelebration';
import { SortSheet } from '@/ui/SortSheet';
import { useCompleting } from '@/ui/useCompleting';
import { CostSheet, type Cost } from '@/ui/CostSheet';
import type { Assignee } from '@/ui/MemberBadge';
import { PostponeSheet } from '@/ui/PostponeSheet';
import { Snackbar } from '@/ui/Snackbar';
import { TaskRow } from '@/ui/TaskRow';
import { TimerBanner } from '@/ui/TimerBanner';
import { useCostPrompt } from '@/ui/useCostPrompt';
import { UpdateCards } from '@/ui/UpdateCards';
import { LostAccessCard } from '@/ui/LostAccessCard';
import { colors, spacing } from '@/ui/theme';

type Undo = { message: string; run: () => void };

export default function HoyScreen() {
  const today = useToday();
  const me = useMe();
  const progress = useStepProgress();
  const { views } = useTaskViews(today);
  const people = useMembers();
  const shared = people.length > 1;
  const absences = useAbsences();
  const vacation = onVacation(absences, today);
  const meAway = me ? absences.find((a) => a.memberId === me.id && covers(a, today)) : undefined;
  const all = todayLists(views);
  // En un hogar compartido, arriba lo mío (y lo conjunto); lo del resto va aparte.
  const split = (list: TaskView[]) => splitByAssignee(list, shared ? (me?.id ?? null) : null);
  const lists = {
    overdue: split(all.overdue).mine,
    today: split(all.today).mine,
    done: all.done,
  };
  const others = shared ? [...split(all.overdue).others, ...split(all.today).others] : [];
  const otherNames = people
    .filter((p) => p.id !== me?.id)
    .map((p) => p.name)
    .join(' y ');
  const assigneeOf = (t: TaskView): Assignee | null => {
    if (!shared) return null;
    if (t.mode === 'joint') return 'joint';
    if (t.openToAll) return 'household';
    const p = people.find((m) => m.id === t.assignedMemberId);
    return p ? { name: p.name, color: p.color } : null;
  };
  const sort = parseTodaySort(useLocalSetting(TODAY_SORT_KEY));
  const collapsedSetting = useLocalSetting(TODAY_COLLAPSED_KEY);
  const collapsed = parseCollapsed(collapsedSetting);
  const toggleSection = (key: string) =>
    setLocal(db, TODAY_COLLAPSED_KEY, toggleCollapsed(collapsedSetting, key));
  const roomOrder = useRooms().map((r) => r.id);
  const groups = groupToday(lists.overdue, lists.today, sort, roomOrder);
  const { unseen } = useInbox();
  const bringShortcut = useLocalSetting(BRING_SHORTCUT_KEY) !== 'off';
  const shop = () => void openBring();
  const openRequests = useRequests().filter((r) => r.status === 'open');
  const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? 'Alguien';
  const noteOf = (t: TaskView): string | null => {
    const r = openRequests.find((q) => q.taskId === t.id);
    if (!r || !me) return t.openToAll ? 'Pendiente del hogar: la hace quien pueda' : null;
    if (r.fromMemberId === me.id) return `Se la has pedido a ${nameOf(r.toMemberId)}`;
    if (r.toMemberId === me.id) return `${nameOf(r.fromMemberId)} te la pide`;
    return null;
  };
  const [picked, setPicked] = useState<TaskView | null>(null);
  // «Aplazar» desde el widget llega como ?postpone=<id>: abre la misma hoja.
  const { postpone: postponeParam } = useLocalSearchParams<{ postpone?: string }>();
  const fromWidget = postponeParam ? views.find((v) => v.id === postponeParam) : undefined;
  const postponing = picked ?? (fromWidget && !fromWidget.doneTodayId ? fromWidget : null);
  const setPostponing = (t: TaskView | null) => {
    if (!t && postponeParam) router.setParams({ postpone: undefined });
    setPicked(t);
  };
  const [undo, setUndo] = useState<Undo | null>(null);
  const cost = useCostPrompt();
  const completing = useCompleting();
  const mascot = useMascotOn();
  const [sorting, setSorting] = useState(false);
  // «Hecha» de una compra desde el widget o un aviso llega como ?coste=<id>: pide el coste.
  const { coste: costParam } = useLocalSearchParams<{ coste?: string }>();
  const fromLink = costParam ? views.find((v) => v.id === costParam && !v.doneTodayId) : undefined;
  const closeLink = () => router.setParams({ coste: undefined });
  // Compras marcadas sin coste (p. ej. desde el temporizador): se piden aquí.
  const { missing } = usePurchases(monthOf(today), today);
  const fixCost = (p: PurchaseRow) =>
    cost.ask(
      {
        title: p.title,
        payer: creditedMember(db, p.completionId) ?? me?.id ?? '',
        saveLabel: 'Guardar',
      },
      (paid) => setPurchaseCost(db, p.completionId, paid, new Date()),
    );
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const showUndo = (u: Undo) => {
    if (timer.current) clearTimeout(timer.current);
    setUndo(u);
    timer.current = setTimeout(() => setUndo(null), 5000);
  };

  const toggle = (task: TaskView) => {
    const now = new Date();
    if (task.doneTodayId) {
      hapticUndo();
      undoCompletion(db, task.doneTodayId, now);
      return;
    }
    if (!me) return;
    // Lo de una persona sin móvil, marcado por un admin, cuenta para ella.
    const by = completedBy(db, task.id, me.id);
    // Vibra y enseña el ✓ al momento; se completa al acabar la animación.
    completing.complete(task.id, () => cost.confirm(task, by, (paid) => complete(task, by, paid)));
  };

  const complete = (task: { id: string; title: string }, by: string, paid: Cost | null) => {
    const now = new Date();
    const completionId = completeTask(db, {
      taskId: task.id,
      memberId: by,
      today: toISODate(now),
      now,
      cost: paid,
    });
    // Encadenadas: avisa de lo que viene después («Recoger el tendedero» en 2 días).
    const next = chainedAfter(views, task.id)
      .map((n) => ` · «${n.title}» ${n.afterDays === 0 ? 'hoy' : `en ${n.afterDays} d`}`)
      .join('');
    showUndo({
      message:
        (by === me?.id ? `«${task.title}» hecha` : `«${task.title}» hecha por ${nameOf(by)}`) +
        (paid ? ` · ${formatEuros(paid.cents)}` : '') +
        next,
      run: () => undoCompletion(db, completionId, new Date()),
    });
  };

  const postpone = (until: ISODate) => {
    if (!postponing) return;
    const task = postponing;
    const previous = task.postponedUntil;
    postponeTask(db, task.id, until, new Date());
    setPostponing(null);
    showUndo({
      message: `Aplazada hasta ${formatRelativeDay(until, today)}`,
      run: () => setPostponedUntil(db, task.id, previous, new Date()),
    });
  };

  const total = lists.overdue.length + lists.today.length + others.length + lists.done.length;
  const pendingMinutes = [...lists.overdue, ...lists.today].reduce((s, t) => s + t.estMinutes, 0);
  const next = views
    .filter((v) => !v.doneTodayId && v.status === 'upcoming')
    .sort((a, b) => a.due.localeCompare(b.due))[0];

  // Todo lo mío hecho y algo hecho hoy: se celebra (0.29).
  const mineLeft = lists.overdue.length + lists.today.length;
  const celebrate = mineLeft === 0 && lists.done.length > 0 && !vacation;
  const todayRecords = useHistory(today, today);
  const todayMinutes = todayRecords.reduce((sum, r) => sum + r.minutes, 0);
  const streak = useMemo(
    // Días seguidos al día hasta ayer, más hoy (ya está todo hecho).
    () => (celebrate ? achievementsData(db, today).totals.runs.current + 1 : 0),
    [celebrate, today],
  );

  const open = (t: TaskView) => router.push({ pathname: '/tarea/[id]', params: { id: t.id } });
  const row = (t: TaskView) => (
    <TaskRow
      key={t.id}
      task={t}
      onToggle={() => toggle(t)}
      onPostpone={() => setPostponing(t)}
      onTimer={me ? () => beginTimer(t.id, me.id) : undefined}
      onOpen={() => open(t)}
      assignee={assigneeOf(t)}
      note={noteOf(t)}
      onShop={bringShortcut && isShoppingTask(t.title) ? shop : undefined}
      steps={progress.get(t.id)}
      completing={completing.completingId === t.id}
    />
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.date}>{formatLongDate(today)}</Text>
            <Text accessibilityRole="header" style={styles.title}>
              Hoy
            </Text>
          </View>
          {mineLeft > 1 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Ordenar (ahora por ${TODAY_SORTS.find((o) => o.value === sort)?.label.toLowerCase()})`}
              onPress={() => setSorting(true)}
              style={styles.bell}
              hitSlop={8}
            >
              <Ionicons
                name="swap-vertical"
                size={24}
                color={sort === 'status' ? colors.ink : colors.primary}
              />
            </Pressable>
          )}
          {bringShortcut && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Lista de la compra (Bring!)"
              onPress={shop}
              style={styles.bell}
              hitSlop={8}
            >
              <Ionicons name="cart-outline" size={26} color={colors.ink} />
            </Pressable>
          )}
          {shared && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                unseen > 0 ? `Peticiones y avisos: ${unseen} sin ver` : 'Peticiones y avisos'
              }
              onPress={() => router.push('/peticiones')}
              style={styles.bell}
              hitSlop={8}
            >
              <Ionicons
                name={unseen > 0 ? 'notifications' : 'notifications-outline'}
                size={26}
                color={colors.ink}
              />
              {unseen > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unseen > 9 ? '9+' : unseen}</Text>
                </View>
              )}
            </Pressable>
          )}
        </View>

        <TimerBanner views={views} />
        {missing.map((p) => (
          <Pressable
            key={p.completionId}
            accessibilityRole="button"
            onPress={() => fixCost(p)}
            style={styles.away}
          >
            <Ionicons name="receipt-outline" size={22} color={colors.ink} />
            <Text style={[styles.muted, { flex: 1, color: colors.ink }]}>
              Falta el coste de «{p.title}» ({formatRelativeDay(p.doneOn, today)}). Toca para
              apuntarlo.
            </Text>
          </Pressable>
        ))}
        <UpdateCards />
        <LostAccessCard />

        {(vacation || meAway) && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/ausencias')}
            style={styles.away}
          >
            <Ionicons name="airplane-outline" size={22} color={colors.ink} />
            <Text style={[styles.muted, { flex: 1, color: colors.ink }]}>
              {vacation
                ? `De vacaciones hasta el ${formatLongDate(vacation.endDate).toLowerCase()}: no hay avisos y las tareas no se acumulan.`
                : `Estás fuera hasta el ${formatLongDate(meAway!.endDate).toLowerCase()}: no te toca nada nuevo.`}
            </Text>
          </Pressable>
        )}

        {total > 0 && (
          <Card style={{ gap: spacing.sm, paddingVertical: spacing.md }}>
            <View style={styles.progressText}>
              <Text style={styles.strong}>
                {lists.done.length} de {total} hechas
              </Text>
              <Text style={styles.muted}>{pendingMinutes} min pendientes</Text>
            </View>
            <ProgressBar value={total ? lists.done.length / total : 0} />
          </Card>
        )}

        {groups.map((g) => (
          <CollapsibleSection
            key={g.key}
            title={g.title}
            count={g.items.length}
            color={g.danger ? colors.danger : undefined}
            collapsed={collapsed.has(g.key)}
            onToggle={() => toggleSection(g.key)}
          >
            {g.items.map(row)}
          </CollapsibleSection>
        ))}
        {celebrate && others.length === 0 && (
          <DoneCelebration
            count={lists.done.length}
            minutes={todayMinutes}
            streak={streak}
            mascot={mascot}
            onAchievements={() => router.push('/logros')}
          />
        )}
        {mineLeft === 0 && others.length === 0 && !celebrate && (
          <EmptyState
            mascot={
              mascot ? (vacation ? 'sleepy' : views.length === 0 ? 'thinking' : 'happy') : null
            }
            title={views.length === 0 ? 'Aún no hay tareas' : 'Todo al día'}
            body={
              views.length === 0
                ? 'Añade las tareas de la casa y Hogarín os dirá qué toca cada día.'
                : next
                  ? `Lo próximo: «${next.title}» ${formatRelativeDay(next.due, today)}.`
                  : 'No hay nada previsto.'
            }
            actions={[
              { label: 'Añadir tarea', onPress: () => router.push('/tarea/nueva') },
              ...(views.length === 0
                ? [{ label: 'Ver habitaciones', onPress: () => router.push('/habitaciones') }]
                : [{ label: 'Ver el calendario', onPress: () => router.push('/calendario') }]),
            ]}
          />
        )}
        {mineLeft === 0 && others.length > 0 && (
          <EmptyState
            mascot={mascot ? 'wink' : null}
            title="Lo tuyo está hecho"
            body={`Queda lo que le toca a ${otherNames}.`}
          />
        )}
        {others.length > 0 && (
          <CollapsibleSection
            title={`De ${otherNames}`}
            count={others.length}
            collapsed={collapsed.has('others')}
            onToggle={() => toggleSection('others')}
          >
            {others.map(row)}
          </CollapsibleSection>
        )}
        {lists.done.length > 0 && (
          <CollapsibleSection
            title="Hechas hoy"
            count={lists.done.length}
            collapsed={collapsed.has('done')}
            onToggle={() => toggleSection('done')}
          >
            {lists.done.map(row)}
          </CollapsibleSection>
        )}
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Nueva tarea"
        onPress={() => router.push('/tarea/nueva')}
        style={({ pressed }) => [styles.fab, pressed && { opacity: 0.85 }]}
      >
        <Ionicons name="add" size={30} color={colors.surface} />
      </Pressable>

      {undo && (
        <Snackbar
          message={undo.message}
          action="Deshacer"
          onAction={() => {
            undo.run();
            setUndo(null);
          }}
        />
      )}

      {cost.sheet}
      <SortSheet
        visible={sorting}
        value={sort}
        onPick={(o) => {
          setLocal(db, TODAY_SORT_KEY, o === 'status' ? null : o);
          setSorting(false);
        }}
        onClose={() => setSorting(false)}
      />
      <CostSheet
        title={fromLink?.title ?? null}
        members={people.map((p) => ({ id: p.id, name: p.name }))}
        payer={fromLink && me ? completedBy(db, fromLink.id, me.id) : ''}
        saveLabel="Hecha"
        onSave={(paid) => {
          if (fromLink && me) complete(fromLink, completedBy(db, fromLink.id, me.id), paid);
          closeLink();
        }}
        onClose={closeLink}
      />

      <PostponeSheet
        title={postponing?.title ?? null}
        today={today}
        onPick={postpone}
        onClose={() => setPostponing(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, paddingBottom: 120, gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center' },
  bell: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: 4,
    right: 2,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 12, fontWeight: '700', color: colors.surface },
  date: { fontSize: 13, color: colors.textSecondary },
  title: { fontSize: 30, fontWeight: '700', color: colors.ink, marginTop: 2 },
  progressText: { flexDirection: 'row', justifyContent: 'space-between' },
  strong: { fontSize: 14, fontWeight: '700', color: colors.ink },
  muted: { fontSize: 14, color: colors.textSecondary },
  away: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: 14,
    backgroundColor: colors.vacationSoft,
    borderLeftWidth: 5,
    borderLeftColor: colors.vacation,
  },
  fab: {
    position: 'absolute',
    right: spacing.xl,
    bottom: spacing.xl,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
});
