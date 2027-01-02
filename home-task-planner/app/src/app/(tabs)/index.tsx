import Ionicons from '@expo/vector-icons/Ionicons';
import { track } from '@/lib/usage';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { requestPinWidget, getWidgetInfo } from 'react-native-android-widget';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { tabUsesTwoPanes, useLayoutClass } from '@/ui/layout';
import { parseOrder, TODAY_ORDER_KEY } from '@/domain/manualOrder';
import { activePairs, orderLogically, orderTag, parseTaskOrder } from '@/domain/logicalOrder';
import { canThank } from '@/domain/thanks';
import { capForDay, DAY_CAP_KEY, DAY_CAP_SEEN_KEY, parseDayCap } from '@/domain/dayCap';
import { myCapState } from '@/db/dayCapData';
import { setThanks } from '@/db/thanks';
import { showUndo as showGlobalUndo } from '@/ui/undoToast';
import { TaskPane } from '@/ui/PaneDetail';
import { TwoPane } from '@/ui/TwoPane';

import { db } from '@/db/client';
import {
  useChat,
  useGroupLink,
  useAbsences,
  useLocalSetting,
  useTaskOrderRaw,
  useMe,
  useMembers,
  usePurchases,
  useRequests,
  useRooms,
  useTaskViews,
  useStepProgress,
  useHistory,
  useMascotOn,
  useDayThanks,
  useActiveTimer,
  useRoutineViews,
  useProfileRow,
} from '@/db/hooks';
import { completedBy } from '@/db/offline';
import { getLocal, getProfile, setLocal } from '@/db/personalRepo';
import {
  groupToday,
  onlyPrioritized,
  parseCollapsed,
  filterByPerson,
  postponedTasks,
  parseTodayPerson,
  parseTodaySort,
  TODAY_PERSON_KEY,
  todayPersonValue,
  type TodayPerson,
  TODAY_COLLAPSED_KEY,
  TODAY_SORT_KEY,
  TODAY_SORTS,
  toggleCollapsed,
  toggleDayCollapsed,
  postponedDayKey,
} from '@/db/todaySort';
import { DENSITY_KEY, groupByDay, parseDensity } from '@/domain/density';
import { GROUP_APP_NAME, GROUP_CARD_DISMISSED_KEY } from '@/domain/groupChat';
import { awayMinutesOn, covers, onVacation } from '@/domain/absences';
import { creditedMember, type PurchaseRow } from '@/db/expenses';
import {
  completeTask,
  postponeTask,
  setPostponedUntil,
  setPurchaseCost,
  undoCompletion,
  setTaskPriority,
} from '@/db/repo';
import { chainedAfter } from '@/domain/chains';
import { splitByAssignee, todayLists, type TaskView } from '@/db/views';
import { formatLongDate, formatRelativeDay, toISODate, type ISODate } from '@/domain/dates';
import { formatEuros, monthOf } from '@/domain/expenses';
import { showIconLabel } from '@/ui/iconLabel';
import { coachMessage, coachQuiet, COACH_HIDDEN_KEY } from '@/domain/coach';
import { tourSteps, TOUR_KEY } from '@/domain/tour';
import { hapticTick, hapticUndo } from '@/lib/haptics';
import { giveBackTask, takeTask } from '@/db/requests';
import { openToHousehold } from '@/db/sharing';
import { activeTaken } from '@/domain/inbox';
import { NewForYouCard } from '@/ui/NewForYouCard';
import { CATEGORIES } from '@/domain/categories';
import { beginTimer } from '@/lib/timerActions';
import { BRING_SHORTCUT_KEY, isShoppingTask, openBring } from '@/lib/bring';
import { useInbox } from '@/lib/useInbox';
import { useToday } from '@/lib/useToday';
import { DeepCleanCard } from '@/ui/DeepCleanCard';
import { RealFrequencyCard } from '@/ui/RealFrequencyCard';
import { WarrantyCard } from '@/ui/WarrantyCard';
import { LoadSharesCard } from '@/ui/LoadSharesCard';
import { useCalm } from '@/ui/calm';
import { CALM_OVERDUE_TITLE } from '@/domain/calm';
import { Button, CollapsibleSection, EmptyState } from '@/ui/components';
import { DayHero } from '@/ui/DayHero';
import { DoneCelebration } from '@/ui/DoneCelebration';
import { celebrationProp } from '@/domain/celebrationProp';
import { greeting } from '@/domain/greeting';
import { ListControls, ViewSheet } from '@/ui/ListControls';
import { OptionSheet } from '@/ui/OptionSheet';
import { fabAway, MascotFab } from '@/ui/MascotFab';
import { HeaderMascot } from '@/ui/HeaderMascot';
import { Enter, useScreenStart } from '@/ui/Enter';
import { usePullRefresh } from '@/ui/PullRefresh';
import { fabItems, type FabAction } from '@/domain/fabMenu';
import { urgentSummary, urgentTasks } from '@/domain/urgentRun';
import { useAchievements } from '@/ui/useAchievements';
import { useCompleting } from '@/ui/useCompleting';
import { CostSheet, type Cost } from '@/ui/CostSheet';
import { rowBadge, type Assignee } from '@/ui/MemberBadge';
import { PostponeSheet } from '@/ui/PostponeSheet';
import { SkipSheet } from '@/ui/SkipSheet';
import { catchUp, nextDueOf, previewCatchUp, skipTask, undoCatchUp, undoSkip } from '@/db/skips';
import { CATCH_UP_DISMISSED_KEY, catchUpCandidates, showCatchUpCard } from '@/domain/catchUp';
import { CatchUpSheet, type CatchUpItem } from '@/ui/CatchUpSheet';
import { NoticeCheckCard } from '@/ui/NoticeCheckCard';
import { PresenceCard } from '@/ui/PresenceCard';
import type { SkipReason } from '@/domain/skips';
import { Snackbar } from '@/ui/Snackbar';
import { SectionChips } from '@/ui/SectionChips';
import { HeaderDate } from '@/ui/HeaderDate';
import { useChainGuard } from '@/ui/ChainSheet';
import { chainTag } from '@/domain/chainWarning';
import { GroupCard, GroupLinkSheet, GroupShareSheet, openGroup } from '@/ui/GroupChat';
import { TaskRow } from '@/ui/TaskRow';
import { TimerBanner } from '@/ui/TimerBanner';
import { TipCard } from '@/ui/TipCard';
import { UrgencyLegend } from '@/ui/UrgencyLegend';
import { CoachCard } from '@/ui/CoachCard';
import {
  duplicateLookup,
  DUPLICATES_DISMISSED_KEY,
  duplicatePairs,
  pairKey,
  parseDismissed,
} from '@/domain/duplicates';
import { doneByLabel } from '@/domain/whoDid';
import { useWhoDid } from '@/ui/useWhoDid';
import { QuickAdd } from '@/ui/QuickAdd';
import { useQuickAdd } from '@/ui/useQuickAdd';
import { startTour, updateTour, useTourAnchor, useTourRun } from '@/ui/tourTargets';
import { useTip } from '@/ui/useTip';
import { WIDGET_NAME } from '@/widget/TodayWidget';
import { useCostPrompt } from '@/ui/useCostPrompt';
import { UpdateCards } from '@/ui/UpdateCards';
import { NoticeCard, RecreatedCard } from '@/ui/NoticeCard';
import { YearReviewCard } from '@/ui/YearReviewCard';
import { FIRST_STEPS_KEY, FirstStepsCard } from '@/ui/FirstStepsCard';
import { InstallHint } from '@/ui/InstallHint';
import { LostAccessCard } from '@/ui/LostAccessCard';
import { colors, fonts, radius, spacing, heading } from '@/ui/theme';

type Undo = { message: string; run: () => void; change?: () => void };

/** Día en que se cerró la tarjeta «Nueva para ti» (0.86). */
const NEW_FOR_YOU_KEY = 'hoy.nuevas.cerrada';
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
  // Filtro de persona (0.35): sustituye a la sección «De …».
  const person = parseTodayPerson(
    useLocalSetting(TODAY_PERSON_KEY),
    people.map((p) => p.id),
  );
  const setPerson = (p: TodayPerson) => setLocal(db, TODAY_PERSON_KEY, todayPersonValue(p));
  const pickPerson = (v: string) =>
    setPerson(v === 'me' ? 'me' : v === 'all' ? 'all' : { memberId: v });
  const personName = (p: TodayPerson) =>
    p === 'me'
      ? 'Para mí'
      : p === 'all'
        ? 'Todas'
        : (people.find((m) => m.id === p.memberId)?.name ?? '');
  const meId = shared ? (me?.id ?? null) : null;
  // Día ligero (0.94, QC2): aviso si hoy me toca más que mi tope.
  const fullCap = parseDayCap(useLocalSetting(DAY_CAP_KEY));
  // Con una ausencia de unas horas hoy (0.96), el tope baja.
  const dayCap =
    fullCap !== null && me ? capForDay(fullCap, awayMinutesOn(absences, me.id, today)) : fullCap;
  const capSeen = useLocalSetting(DAY_CAP_SEEN_KEY) === today;
  const capMinutes = useMemo(
    () =>
      dayCap
        ? myCapState(
            views,
            meId,
            today,
            absences,
            people.map((p) => p.id),
          ).minutes
        : 0,
    [dayCap, views, meId, today, absences, people],
  );
  const overCap = dayCap !== null && !capSeen && capMinutes > dayCap;
  // «Urgentes» (0.59): solo lo vencido, mientras dure la visita a Hoy.
  const [urgentOnly, setUrgentOnly] = useState(false);
  // «Solo las priorizadas» (0.101, lienzo 38, PR5 A): como «Solo lo urgente», mientras dure la visita.
  const [prioOnly, setPrioOnly] = useState(false);
  const newDismissed = useLocalSetting(NEW_FOR_YOU_KEY);
  // «Ponerse al día» (0.89, QA1): vencidas de otros días, mías o sin asignar.
  const catchUpList = catchUpCandidates(lists.overdue, today, me?.id ?? null);
  const catchUpDismissed = useLocalSetting(CATCH_UP_DISMISSED_KEY);
  const [catchUpItems, setCatchUpItems] = useState<CatchUpItem[] | null>(null);
  const openCatchUp = () => {
    const next = previewCatchUp(
      db,
      catchUpList.map((t) => t.id),
      today,
    );
    setCatchUpItems(
      catchUpList.map((t) => ({
        id: t.id,
        title: t.title,
        roomName: t.roomName,
        next: next.get(t.id) ?? null,
      })),
    );
  };
  // Tipo de tarea (0.84, RA5): mientras dure la visita a Hoy, como «Solo lo urgente».
  const [category, setCategory] = useState<string>('all');
  const byCategory = (list: TaskView[]) =>
    onlyPrioritized(
      category === 'all' ? list : list.filter((t) => t.category === category),
      prioOnly,
    );
  const categoryOptions = [
    { value: 'all', label: 'Todo el hogar' },
    ...CATEGORIES.filter((c) => views.some((v) => v.category === c.id)).map((c) => ({
      value: c.id,
      label: `${c.emoji} ${c.label}`,
    })),
  ];
  const shown = {
    overdue: byCategory(filterByPerson(all.overdue, person, meId)),
    today: urgentOnly ? [] : byCategory(filterByPerson(all.today, person, meId)),
  };
  // Aplazadas (0.37.1): fuera de Hoy hasta su día, pero a la vista en su propia sección.
  const postponed = byCategory(filterByPerson(postponedTasks(views, today), person, meId));
  const mineView = person === 'me' || !shared;
  // En las hechas, el círculo es quien la hizo, no a quien le tocaba (0.38.0).
  const assigneeOf = (t: TaskView): Assignee | null => rowBadge(t, people);
  const sort = parseTodaySort(useLocalSetting(TODAY_SORT_KEY));
  // Tamaño de las filas (0.77): en compacta y mínima, plegadas en chips y aplazadas por día.
  const density = parseDensity(useLocalSetting(DENSITY_KEY));
  const tight = density !== 'comoda';
  const collapsedSetting = useLocalSetting(TODAY_COLLAPSED_KEY);
  const collapsed = parseCollapsed(collapsedSetting);
  const toggleSection = (key: string) =>
    setLocal(db, TODAY_COLLAPSED_KEY, toggleCollapsed(collapsedSetting, key));
  const roomList = useRooms();
  const roomOrder = roomList.map((r) => r.id);
  const quick = useQuickAdd(roomList);
  const clock = new Date();
  // Modo calma (0.99, QE2): las vencidas, «De otros días», sin rojo ni recuento.
  const calm = useCalm();
  // Orden lógico (0.105, lienzo 49.1): de arriba abajo y de seco a mojado, sin bloquear nada.
  const taskOrderRaw = useTaskOrderRaw();
  const orderPairsNow = useMemo(
    () => activePairs(views, parseTaskOrder(taskOrderRaw)),
    [views, taskOrderRaw],
  );
  const pendingToday = [...all.overdue, ...all.today];
  const groups = groupToday(
    shown.overdue,
    shown.today,
    sort,
    roomOrder,
    clock.getHours() * 60 + clock.getMinutes(),
    parseOrder(useLocalSetting(TODAY_ORDER_KEY)),
  ).map((g) => {
    // Con «Mi orden» manda el de cada persona (DL5 A); el orden lógico solo pone la línea.
    const items = sort === 'manual' ? g.items : orderLogically(g.items, orderPairsNow);
    return calm && g.key === 'overdue'
      ? { ...g, items, title: CALM_OVERDUE_TITLE, danger: false }
      : { ...g, items };
  });
  const calmCount = (key: string, n: number) =>
    calm && (key === 'overdue' || key === 'postponed') ? null : n;
  const { unseen } = useInbox();
  // Mensajes del hogar (0.104.1): con ellos encendidos, el bocadillo de la cabecera abre el hilo
  // y lleva sus sin leer; la campana cuenta solo peticiones y avisos.
  const chat = useChat();
  const chatUnread = chat.unread;
  // Grupo del hogar (0.79, lienzo de UX 17): botón en la cabecera y «Enviar al grupo…».
  const group = useGroupLink();
  const groupCardClosed = useLocalSetting(GROUP_CARD_DISMISSED_KEY) === '1';
  const [groupSheet, setGroupSheet] = useState(false);
  const [sharing, setSharing] = useState<string | null>(null);
  const chain = useChainGuard(views);
  const bringShortcut = useLocalSetting(BRING_SHORTCUT_KEY) !== 'off';
  const shop = () => void openBring();
  const allRequests = useRequests();
  const openRequests = allRequests.filter((r) => r.status === 'open');
  const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? 'Alguien';
  // «Nueva para ti» (0.86, RV6): lo que el ajuste automático de hoy me ha dado.
  const newForMe = me
    ? views
        .filter((v) => v.autoOn === today && v.assignedMemberId === me.id && !v.doneTodayId)
        .sort((a, b) => a.due.localeCompare(b.due))
    : [];
  const noteOf = (t: TaskView): string | null => {
    // Hechas hoy (0.37): quién la hizo, que puede no ser a quien le tocaba.
    if (t.doneTodayId) {
      // Solo si no la hizo a quien le tocaba: si no, el círculo ya lo dice.
      const usual = t.mode !== 'joint' && !t.openToAll && t.assignedMemberId;
      const differs = !(t.doneTodayBy.length === 1 && t.doneTodayBy[0] === usual);
      return shared && t.doneTodayBy.length > 0 && differs
        ? `Hecha por ${doneByLabel(t.doneTodayBy, people, me?.id ?? null)}`
        : null;
    }
    if (t.postponedUntil && t.postponedUntil > today) {
      // Agrupadas por día (DE3), la fila no repite la fecha.
      if (tight) return null;
      return `Aplazada hasta ${formatRelativeDay(t.postponedUntil, today)}`;
    }
    // «La hago yo» (0.83): «La haces por Luis» / «Ana la hace por ti».
    const taken = me ? activeTaken(allRequests, t) : null;
    if (taken && me) {
      if (taken.toMemberId === me.id) return `La haces por ${nameOf(taken.fromMemberId)}`;
      return `${nameOf(taken.toMemberId)} la hace por ${taken.fromMemberId === me.id ? 'ti' : nameOf(taken.fromMemberId)}`;
    }
    const r = openRequests.find((q) => q.taskId === t.id);
    if (!r && shared && me && t.autoOn === today && t.assignedMemberId === me.id) {
      return 'Nueva para ti';
    }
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
  // «Eliminar tarea» (0.44): se quita de hoy con un motivo y vuelve en su siguiente vez.
  const [skipping, setSkipping] = useState<TaskView | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const who = useWhoDid(people, me?.id ?? null);
  // Tareas repetidas en una habitación (0.37), p. ej. dos personas la añadieron a la vez.
  const dupDismissed = useLocalSetting(DUPLICATES_DISMISSED_KEY);
  const dupPairs = duplicatePairs(views, parseDismissed(dupDismissed));
  const cost = useCostPrompt();
  const completing = useCompleting();
  const mascot = useMascotOn();
  const [sheet, setSheet] = useState<'sort' | 'urgent' | 'routine' | 'timer' | null>(null);
  // Pantallas anchas (0.91, PA1): la ficha se abre a la derecha en vez de en otra pantalla.
  const panes = tabUsesTwoPanes(useLayoutClass(), 'index');
  const [selected, setSelected] = useState<string | null>(null);
  const openId = (id: string) =>
    panes ? setSelected(id) : router.push({ pathname: '/tarea/[id]', params: { id } });
  // Tutorial guiado (0.30): llega como ?tour=nuevo|unido al crear o unirse, o ?tour=otra vez
  // desde Hogar. Se marca como visto en este móvil.
  const { tour: tourParam } = useLocalSearchParams<{ tour?: string }>();
  const tourSeen = useLocalSetting(TOUR_KEY) === 'done';
  const touring = !!tourParam && !!me && !(tourSeen && tourParam !== 'otra');
  const scrollRef = useRef<ScrollViewInstance>(null);
  const enterSince = useScreenStart();
  const pull = usePullRefresh();
  // «Añadir» con texto arriba del todo; al bajar se recoge en el círculo (0.59).
  const [fabExtended, setFabExtended] = useState(true);
  const [fabHidden, setFabHidden] = useState(false);
  // Una tarjeta a la vez (0.108, tablero 54, RV2 A): con el aviso de permisos, «Primeros pasos» espera.
  const [noticeOn, setNoticeOn] = useState(false);
  const lastY = useRef(0);
  // Lo que el tutorial resalta en Hoy (0.43); la lista se sube para que se vea.
  const toTop = () => scrollRef.current?.scrollTo({ y: 0, animated: false });
  const rowAnchor = useTourAnchor('hoy.row', toTop);
  const addAnchor = useTourAnchor('hoy.add', toTop);
  const fabAnchor = useTourAnchor('hoy.fab');
  // Horarios: se ofrecen aquí en vez de en la bienvenida (0.30).
  const profileRow = useProfileRow(me?.id ?? null);
  const needsProfile = !!me && !profileRow && getProfile(db, me.id) === null;
  const profileTip = useTip('perfil');
  const widgetTip = useTip('widget');
  const swipeTip = useTip('gestos');
  const barTip = useTip('barra');
  const [hasWidget, setHasWidget] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    getWidgetInfo(WIDGET_NAME)
      .then((list) => alive && setHasWidget(list.length > 0))
      .catch(() => alive && setHasWidget(true));
    return () => {
      alive = false;
    };
  }, []);
  // «Hecha» de una compra desde el widget o un aviso llega como ?coste=<id>: pide el coste.
  const { coste: costParam, encadenada: chainParam } = useLocalSearchParams<{
    coste?: string;
    encadenada?: string;
  }>();
  const fromLink = costParam ? views.find((v) => v.id === costParam && !v.doneTodayId) : undefined;
  const closeLink = () => router.setParams({ coste: undefined });
  // «Hecha» desde un aviso de una encadenada que espera (0.80): llega como ?encadenada=<id> y
  // aquí se pregunta antes de marcarla.
  const chainLink = chainParam
    ? views.find((v) => v.id === chainParam && !v.doneTodayId)
    : undefined;
  const chainSeen = useRef<string | null>(null);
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
    const run = () =>
      completing.complete(task.id, () =>
        cost.confirm(task, by, (paid) => complete(task, by, paid)),
      );
    // Encadenada cuya anterior no se ha hecho (0.80, EN1): pregunta antes.
    chain.guard(task, run, (previous) => {
      complete(previous, completedBy(db, previous.id, me.id), null);
      run();
    });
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
    const extra = (paid ? ` · ${formatEuros(paid.cents)}` : '') + next;
    // En un hogar compartido se puede cambiar quién la hizo desde el aviso (0.37).
    const announce = (id: string, ids: string[]) =>
      showUndo({
        message: shared
          ? `«${task.title}» hecha por ${doneByLabel(ids, people, me?.id ?? null)}${extra}`
          : `«${task.title}» hecha${extra}`,
        run: () => undoCompletion(db, id, new Date()),
        change: shared
          ? () => who.open({ completionId: id, title: task.title, current: ids, onDone: announce })
          : undefined,
      });
    announce(completionId, [by]);
  };

  const onChainLink = useEffectEvent((task: TaskView) => toggle(task));
  useEffect(() => {
    if (!chainLink || chainSeen.current === chainLink.id) return;
    chainSeen.current = chainLink.id;
    router.setParams({ encadenada: undefined });
    onChainLink(chainLink);
  }, [chainLink]);

  // «Ya lo hice» desde la ficha de Ajustes rápidos (0.73) llega como ?hecha=<id>: se marca
  // igual que al tocar el círculo. Solo tareas que existen y aún no están hechas hoy.
  const { hecha: doneParam } = useLocalSearchParams<{ hecha?: string }>();
  const handledDone = useRef<string | null>(null);
  useEffect(() => {
    if (!doneParam || handledDone.current === doneParam || !me) return;
    const task = views.find((v) => v.id === doneParam);
    if (!task) return;
    handledDone.current = doneParam;
    router.setParams({ hecha: undefined });
    if (!task.doneTodayId) toggle(task);
    // toggle cambia en cada pintado; basta con reaccionar al parámetro y a la lista.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneParam, views, me]);

  const postpone = (until: ISODate) => {
    if (!postponing) return;
    const task = postponing;
    const previous = task.postponedUntil;
    postponeTask(db, task.id, until, new Date());
    setPostponing(null);
    showUndo({
      message: `Aplazada hasta ${formatRelativeDay(until, today)}: la tienes en «Aplazadas»`,
      run: () => setPostponedUntil(db, task.id, previous, new Date()),
    });
  };

  // «Quitar aplazamiento» (0.51) desde el «⋯» de una aplazada: vuelve a su día, con deshacer.
  const unpostpone = (task: TaskView) => {
    const previous = task.postponedUntil;
    setPostponedUntil(db, task.id, null, new Date());
    showUndo({
      message: `«${task.title}» ya no está aplazada`,
      run: () => setPostponedUntil(db, task.id, previous, new Date()),
    });
  };

  const confirmCatchUp = (ids: string[]) => {
    setCatchUpItems(null);
    if (!me || ids.length === 0) return;
    const chosen = new Set(ids);
    const items = catchUpList
      .filter((t) => chosen.has(t.id))
      .map((t) => ({ taskId: t.id, due: t.due }));
    const undoInfo = catchUp(db, { items, memberId: me.id, today, now: new Date() });
    setLocal(db, CATCH_UP_DISMISSED_KEY, null);
    hapticUndo();
    showUndo({
      message:
        items.length === 1
          ? 'Al día: 1 tarea vuelve a su próxima vez'
          : `Al día: ${items.length} tareas vuelven a su próxima vez`,
      run: () => undoCatchUp(db, undoInfo, new Date()),
    });
  };

  const skip = (reason: SkipReason, note: string | null) => {
    if (!skipping || !me) return;
    const task = skipping;
    setSkipping(null);
    const now = new Date();
    const undoInfo = skipTask(db, {
      taskId: task.id,
      memberId: me.id,
      today,
      due: task.due,
      reason,
      note,
      now,
    });
    hapticUndo();
    const next = nextDueOf(db, task.id, today);
    showUndo({
      message: `«${task.title}» eliminada de hoy${next ? `: vuelve ${formatRelativeDay(next, today)}` : ''}`,
      run: () => undoSkip(db, undoInfo, new Date()),
    });
  };

  // «La hago yo» (0.83, lienzo de UX 21): coger, solo esta vez, una tarea de otra persona o del
  // hogar. Le queda un aviso a quien la tenía; «Deshacer» se la devuelve.
  const canTake = (t: TaskView) =>
    !!me &&
    shared &&
    !t.doneTodayId &&
    t.mode !== 'joint' &&
    (t.openToAll || (!!t.assignedMemberId && t.assignedMemberId !== me.id));
  const take = (t: TaskView) => {
    if (!me) return;
    const previous = t.openToAll ? null : t.assignedMemberId;
    const id = takeTask(db, t.id, me.id, new Date());
    hapticUndo();
    showUndo({
      message: previous
        ? `«${t.title}» pasa a ti. Avisamos a ${nameOf(previous)}.`
        : `«${t.title}» pasa a ti`,
      run: () => {
        if (id) giveBackTask(db, id, new Date());
        else openToHousehold(db, t.id, new Date());
      },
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
  // Racha para la tarjeta del día: los días seguidos al día, y hoy si ya no queda nada (0.57).
  // Se recalcula tras la animación del check, para que el toque responda al momento (RN3 A).
  const runs = useAchievements(today, [lists.done.length, total]).totals.runs.current;
  const heroStreak = total > 0 ? runs + (celebrate ? 1 : 0) : 0;
  // Días seguidos al día hasta ayer, más hoy (ya está todo hecho).
  const streak = celebrate ? runs + 1 : 0;

  // La primera fila visible es la que enseña el tutorial.
  const firstRowId = groups.find((g) => !collapsed.has(g.key) && g.items.length > 0)?.items[0]?.id;
  const firstRow = groups.flatMap((g) => g.items).find((t) => t.id === firstRowId);
  const steps = tourSteps({
    name: me?.name ?? '',
    rowTitle: firstRow?.title ?? null,
    alone: people.length <= 1,
    joined: tourParam === 'unido',
    short: tourParam === 'nuevo' || tourParam === 'unido',
  });
  const askProfile = () => router.push({ pathname: '/perfil', params: { inicial: '1' } });

  // El tutorial va por varias pantallas (0.43): Hoy lo arranca y `TourHost` lo enseña.
  const tourRun = useTourRun();
  const tourStarted = useRef(false);
  const [tourLatest] = useState(() => ({ steps, needsProfile, firstRowId, swipeTip, barTip }));
  useEffect(() => {
    Object.assign(tourLatest, { steps, needsProfile, firstRowId, swipeTip, barTip });
  });
  useEffect(() => {
    if (!tourParam) {
      tourStarted.current = false;
      return;
    }
    if (!touring || tourStarted.current) return;
    tourStarted.current = true;
    const { steps: first, needsProfile: ask } = tourLatest;
    startTour({
      steps: first,
      // Con el tutorial corto, los horarios están en «Primeros pasos».
      finalAction:
        ask && tourParam === 'otra'
          ? { label: 'Decirte mis horarios', onPress: askProfile }
          : undefined,
      onFinish: () => {
        setLocal(db, TOUR_KEY, 'done');
        track('tutorial.fin');
        // El tutorial ya enseña los gestos.
        if (tourLatest.firstRowId) {
          tourLatest.swipeTip.dismiss();
          tourLatest.barTip.dismiss();
        }
        // Tras volver a Hoy, se quita el parámetro para que no vuelva a empezar.
        setTimeout(() => router.setParams({ tour: undefined }), 50);
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [touring, tourParam]);
  const stepsKey = steps.map((st) => `${st.key}:${st.title}`).join('|');
  useEffect(() => {
    if (tourRun) updateTour(tourLatest.steps);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepsKey, !!tourRun]);
  const pinWidget = () => {
    track('widget.anadir');
    return requestPinWidget({ widgetName: WIDGET_NAME })
      .then((ok) => ok && widgetTip.dismiss())
      .catch(() => undefined);
  };

  // Hogarín anima (0.33): un mensaje, si no hay ya un consejo en pantalla.
  const routineViews = useRoutineViews(today, views);
  const routinesInUse = routineViews.length > 0;
  const coachHidden = coachQuiet(useLocalSetting(COACH_HIDDEN_KEY), today);
  // «Primeros pasos» (0.69) ya incluye la rutina y el widget: sin sus consejos sueltos.
  const firstStepsState = useLocalSetting(FIRST_STEPS_KEY);
  const firstStepsOn = firstStepsState === 'nuevo' || firstStepsState === 'unido';
  // Los consejos de gestos y de la rayita salen al marcar la primera tarea (RV2 A).
  const anyDone = views.some((v) => v.lastDone !== null);
  const tipsReady = !!firstRowId && anyDone;
  const anyTip =
    firstStepsOn ||
    (tipsReady && (swipeTip.show || barTip.show)) ||
    (needsProfile && profileTip.show) ||
    (hasWidget === false && widgetTip.show);
  const coach =
    mascot && !touring && !anyTip && !coachHidden && me
      ? coachMessage({
          name: me.name,
          today,
          hour: new Date().getHours(),
          pending: mineLeft,
          pendingMinutes,
          overdue: lists.overdue.map((t) => ({
            id: t.id,
            title: t.title,
            estMinutes: t.estMinutes,
          })),
          doneToday: lists.done.length,
          vacation: !!vacation,
          usesSteps: progress.size > 0,
          usesRoutines: routinesInUse,
        })
      : null;

  // Hogarín en el botón flotante (0.38): su cara del momento y los atajos de su menú.
  const activeTimer = useActiveTimer();
  const urgentRooms = roomList
    .map((r) => ({ room: r, tasks: urgentTasks(views, r.id) }))
    .filter((r) => r.tasks.length > 0);
  const routinesToday = routineViews.filter(
    (r) => r.enabled && r.activeToday && r.pending.length > 0,
  );
  const timerCandidates = groups.flatMap((g) => g.items).slice(0, 8);
  const fabExpression = !mascot
    ? null
    : (coach?.expression ??
      (vacation
        ? 'sleepy'
        : celebrate
          ? 'celebrate'
          : lists.overdue.length >= 3
            ? 'worried'
            : 'happy'));
  const runUrgent = (roomId: string) =>
    router.push({ pathname: '/habitacion/urgente', params: { id: roomId } });
  const runRoutine = (id: string) => router.push({ pathname: '/rutina/recorrer', params: { id } });
  const pickFab = (key: FabAction) => {
    if (key === 'new') router.push('/tarea/nueva');
    else if (key === 'extra') router.push('/ya-lo-hice');
    else if (key === 'report') router.push('/reportar');
    else if (key === 'ask') router.push('/ayuda');
    else if (key === 'urgent') {
      if (urgentRooms.length === 1) runUrgent(urgentRooms[0].room.id);
      else setSheet('urgent');
    } else if (key === 'routine') {
      if (routinesToday.length === 1) runRoutine(routinesToday[0].id);
      else setSheet('routine');
    } else if (activeTimer || timerCandidates.length === 0) router.push('/temporizador');
    else setSheet('timer');
  };

  const open = (t: TaskView) => openId(t.id);
  // «Gracias» (0.92, QB4) en lo que hizo otra persona hoy.
  const dayThanks = useDayThanks(today);
  const thanksFor = (t: TaskView) => {
    if (!t.doneTodayId || !me || !canThank(t.doneTodayBy, me.id)) return null;
    const doneId = t.doneTodayId;
    const on = (dayThanks.get(doneId) ?? []).includes(me.id);
    const names = t.doneTodayBy
      .map((id) => people.find((p) => p.id === id)?.name)
      .filter(Boolean)
      .join(' y ');
    return {
      on,
      name: names || 'quien la hizo',
      onPress: () => {
        setThanks(db, doneId, me.id, !on, new Date());
        if (!on) {
          hapticTick(true);
          showGlobalUndo(`Le has dado las gracias a ${names || 'quien la hizo'}`, () =>
            setThanks(db, doneId, me.id, false, new Date()),
          );
        }
      },
    };
  };
  // Orden de las filas en pantalla, para la entrada escalonada (0.75).
  const order = new Map(groups.flatMap((g) => g.items).map((t, i) => [t.id, i]));
  const row = (t: TaskView) => (
    <Enter key={t.id} index={order.get(t.id) ?? 0} since={enterSince}>
      {rowItem(t)}
    </Enter>
  );
  const rowItem = (t: TaskView) => {
    const item = (
      <TaskRow
        key={t.id}
        task={t}
        onToggle={() => toggle(t)}
        onPostpone={() => setPostponing(t)}
        onSkip={!t.oneOff && me ? () => setSkipping(t) : undefined}
        onUnpostpone={
          t.postponedUntil && t.postponedUntil > today ? () => unpostpone(t) : undefined
        }
        onTimer={me ? () => beginTimer(t.id, me.id) : undefined}
        onOpen={() => open(t)}
        onShare={shared ? () => setSharing(t.title) : undefined}
        onTake={canTake(t) ? () => take(t) : undefined}
        onPriority={
          !t.doneTodayId ? () => setTaskPriority(db, t.id, !t.prioritized, new Date()) : undefined
        }
        chain={chainTag(t, views) ?? orderTag(t.id, pendingToday, orderPairsNow)}
        assignee={assigneeOf(t)}
        note={noteOf(t)}
        onShop={bringShortcut && isShoppingTask(t.title) ? shop : undefined}
        steps={progress.get(t.id)}
        completing={completing.completingId === t.id}
        density={density}
        thanks={thanksFor(t)}
      />
    );
    const shown =
      panes && t.id === selected ? (
        <View key={t.id} style={styles.selected}>
          {item}
        </View>
      ) : (
        item
      );
    return t.id === firstRowId ? (
      <View key={t.id} ref={rowAnchor} collapsable={false}>
        {shown}
      </View>
    ) : (
      shown
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <TwoPane
        enabled={panes}
        detail={<TaskPane id={selected} onClose={() => setSelected(null)} />}
      >
        <View style={{ flex: 1 }}>
          <ScrollView
            ref={scrollRef}
            refreshControl={pull.refreshControl}
            contentContainerStyle={styles.content}
            scrollEventThrottle={64}
            onScroll={(e) => {
              const y = e.nativeEvent.contentOffset.y;
              const top = y < 24;
              if (top !== fabExtended) setFabExtended(top);
              // Hogarín se aparta al bajar y vuelve al subir un poco (0.77, DE6).
              const hide = fabAway(lastY.current, y, fabHidden);
              lastY.current = y;
              if (hide !== fabHidden) setFabHidden(hide);
            }}
          >
            <View style={styles.header}>
              {mascot && (
                <View style={styles.headerMascot}>
                  <HeaderMascot size={36} expression={vacation ? 'sleepy' : 'happy'} />
                </View>
              )}
              <View style={styles.headerText}>
                {/* El saludo es el título de la pantalla (0.57); «Hoy» va en la pestaña. */}
                {/* Siempre en una línea (0.68, 0.98.1): con los iconos más juntos casi siempre cabe; si
                    no, la letra se reduce un poco. */}
                <Text
                  accessibilityRole="header"
                  style={styles.title}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                >
                  {greeting(new Date().getHours(), me?.name)}
                </Text>
                <HeaderDate day={today} style={styles.date} />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Progreso: resúmenes, estadísticas y logros"
                onLongPress={() => showIconLabel('Progreso: resúmenes, estadísticas y logros')}
                onPress={() => router.push('/progreso')}
                style={styles.bell}
                hitSlop={8}
              >
                <Ionicons name="trophy-outline" size={22} color={colors.ink} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Buscar tareas"
                onLongPress={() => showIconLabel('Buscar tareas')}
                onPress={() => router.push('/buscar')}
                style={styles.bell}
                hitSlop={8}
              >
                <Ionicons name="search" size={22} color={colors.ink} />
              </Pressable>
              {shared && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    unseen > 0 ? `Peticiones y avisos: ${unseen} sin ver` : 'Peticiones y avisos'
                  }
                  onLongPress={() => showIconLabel('Peticiones y avisos')}
                  onPress={() => router.push('/peticiones')}
                  style={styles.bell}
                  hitSlop={8}
                >
                  <Ionicons
                    name={unseen > 0 ? 'notifications' : 'notifications-outline'}
                    size={23}
                    color={colors.ink}
                  />
                  {unseen > 0 && (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{unseen > 9 ? '9+' : unseen}</Text>
                    </View>
                  )}
                </Pressable>
              )}
              {shared && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    chat.visible
                      ? chatUnread > 0
                        ? `Mensajes del hogar: ${chatUnread} sin leer`
                        : 'Mensajes del hogar'
                      : group
                        ? `Abrir el grupo del hogar en ${GROUP_APP_NAME[group.app]}`
                        : 'Conectar el grupo del hogar'
                  }
                  accessibilityHint={
                    group
                      ? 'Mantén pulsado para cambiar o quitar el grupo del hogar'
                      : chat.visible
                        ? 'Mantén pulsado para conectar el grupo del hogar'
                        : undefined
                  }
                  onPress={() =>
                    chat.visible
                      ? router.push('/chat')
                      : group
                        ? void openGroup(group)
                        : setGroupSheet(true)
                  }
                  onLongPress={() => setGroupSheet(true)}
                  style={styles.bell}
                  hitSlop={8}
                >
                  <Ionicons
                    name={chat.visible || group ? 'chatbubbles' : 'chatbubbles-outline'}
                    size={22}
                    color={chat.visible || group ? colors.primaryDark : colors.ink}
                  />
                  {chatUnread > 0 && (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{chatUnread > 9 ? '9+' : chatUnread}</Text>
                    </View>
                  )}
                </Pressable>
              )}
            </View>

            {coach && (
              <CoachCard
                message={coach}
                onAction={() => {
                  const a = coach.action;
                  if (a?.taskId) openId(a.taskId);
                  else if (a?.route) router.push(a.route as never);
                }}
                onClose={() => setLocal(db, COACH_HIDDEN_KEY, today)}
              />
            )}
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
            <NoticeCard />
            <RecreatedCard />
            {!touring && <NoticeCheckCard mascot={mascot} onVisible={setNoticeOn} />}
            {!touring && shared && <PresenceCard today={today} />}
            {!touring && me && showCatchUpCard(catchUpList.length, catchUpDismissed, today) && (
              <TipCard
                mascot={mascot}
                expression="happy"
                title={`Se han juntado ${catchUpList.length} de otros días`}
                body="Pasa en todas las casas. ¿Empezamos desde hoy, sin contar nada como hecho?"
                action={{ label: 'Ponerse al día', onPress: openCatchUp }}
                onDismiss={() => setLocal(db, CATCH_UP_DISMISSED_KEY, today)}
              />
            )}
            {shared && newDismissed !== today && (
              <NewForYouCard
                tasks={newForMe}
                today={today}
                onDismiss={() => setLocal(db, NEW_FOR_YOU_KEY, today)}
              />
            )}
            {shared && !group && !groupCardClosed && (
              <GroupCard
                onConnect={() => setGroupSheet(true)}
                onClose={() => setLocal(db, GROUP_CARD_DISMISSED_KEY, '1')}
              />
            )}
            <UpdateCards />
            {!touring && <InstallHint />}
            {!touring && !noticeOn && (
              <FirstStepsCard
                anyDone={anyDone}
                alone={people.length <= 1}
                hasWidget={hasWidget !== false}
                hasProfile={!needsProfile}
                onPinWidget={() => void pinWidget()}
              />
            )}
            {!touring && <YearReviewCard hasHistory={anyDone} />}
            {!touring && dupPairs.length > 0 && (
              <TipCard
                mascot={mascot}
                expression="thinking"
                title="¿Tarea repetida?"
                body={
                  dupPairs.length === 1
                    ? `«${dupPairs[0][0].title}» parece estar dos veces en ${dupPairs[0][0].roomName}.`
                    : `Hay ${dupPairs.length} tareas que parecen repetidas.`
                }
                action={{ label: 'Revisar', onPress: () => router.push('/duplicados') }}
                onDismiss={() =>
                  setLocal(
                    db,
                    DUPLICATES_DISMISSED_KEY,
                    [
                      ...parseDismissed(dupDismissed),
                      ...dupPairs.map(([a, b]) => pairKey(a.id, b.id)),
                    ].join(','),
                  )
                }
              />
            )}
            <LostAccessCard />
            {!touring && tipsReady && swipeTip.show ? (
              <TipCard
                mascot={mascot}
                expression="wink"
                title="Más rápido, deslizando"
                body="Desliza una tarea a la derecha para marcarla y a la izquierda para aplazarla. El cronómetro está en «⋯»."
                onDismiss={swipeTip.dismiss}
              />
            ) : !touring && tipsReady && barTip.show ? (
              <TipCard
                mascot={mascot}
                expression="thinking"
                title="La rayita de colores"
                body="Es lo que le falta a cada tarea para tocar: se llena según pasan los días desde la última vez."
                onDismiss={barTip.dismiss}
              >
                <UrgencyLegend />
              </TipCard>
            ) : !touring && !firstStepsOn && needsProfile && profileTip.show ? (
              <TipCard
                mascot={mascot}
                title="¿A qué hora estás en casa?"
                body="Dime cuándo te levantas, te acuestas y estás fuera, y te aviso en mejores momentos."
                action={{ label: 'Decírtelo', onPress: askProfile }}
                onDismiss={profileTip.dismiss}
              />
            ) : (
              !touring &&
              !firstStepsOn &&
              hasWidget === false &&
              widgetTip.show && (
                <TipCard
                  mascot={mascot}
                  expression="happy"
                  title="Hoy, en la pantalla de inicio"
                  body="Con el widget ves lo que toca y lo marcas sin abrir la app."
                  action={{ label: 'Añadir el widget', onPress: () => void pinWidget() }}
                  onDismiss={widgetTip.dismiss}
                />
              )
            )}

            {roomList.length > 0 && (
              <View ref={addAnchor} collapsable={false}>
                <QuickAdd
                  rooms={roomList}
                  defaultRoomId={roomList[0].id}
                  today={today}
                  onAdd={quick.add}
                  onMore={quick.more}
                  duplicateOf={(title, roomId) => duplicateLookup(views)(title, [roomId])}
                />
              </View>
            )}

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

            {(shared || mineLeft > 1) && (
              <ListControls
                shared={shared}
                person={todayPersonValue(person) ?? 'me'}
                onPerson={pickPerson}
                active={
                  urgentOnly ||
                  prioOnly ||
                  category !== 'all' ||
                  sort !== 'status' ||
                  typeof person === 'object'
                }
                onView={() => setSheet('sort')}
                onBudget={() => router.push('/tanda')}
              />
            )}

            {total > 0 && (
              <DayHero
                done={lists.done.length}
                total={total}
                pendingMinutes={pendingMinutes}
                pending={mineLeft}
                others={others.length}
                overdue={calm ? 0 : lists.overdue.length}
                streak={heroStreak}
              />
            )}

            {tight && (
              <SectionChips
                sections={[
                  ...groups.map((g) => ({
                    key: g.key,
                    title: g.title,
                    count: calmCount(g.key, g.items.length),
                    danger: g.danger,
                  })),
                  ...(postponed.length > 0
                    ? [
                        {
                          key: 'postponed',
                          title: 'Aplazadas',
                          count: calmCount('postponed', postponed.length),
                        },
                      ]
                    : []),
                  ...(lists.done.length > 0
                    ? [{ key: 'done', title: 'Hechas hoy', count: lists.done.length }]
                    : []),
                ].filter((c) => collapsed.has(c.key))}
                onOpen={toggleSection}
              />
            )}
            {overCap && (
              <View style={styles.capCard} accessibilityLiveRegion="polite">
                <Text style={styles.capText}>
                  <Text style={{ fontWeight: '800' }}>Hoy te tocan ~{capMinutes} min</Text>, más que
                  tu tope de {dayCap}
                  {fullCap !== null && dayCap !== fullCap
                    ? ' (hoy menos: estarás fuera unas horas)'
                    : ''}
                  .
                </Text>
                <View style={styles.capActions}>
                  <Button label="Pasar lo que sobra" onPress={() => router.push('/aligerar')} />
                  <Button
                    label="Así está bien"
                    variant="secondary"
                    onPress={() => setLocal(db, DAY_CAP_SEEN_KEY, today)}
                    style={{ borderWidth: 0 }}
                  />
                </View>
              </View>
            )}
            <DeepCleanCard today={today} version={views} />
            <RealFrequencyCard today={today} version={views} />
            <WarrantyCard today={today} />
            <LoadSharesCard />
            {sort === 'manual' && groups.length > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cambiar mi orden"
                onPress={() => router.push('/ordenar')}
                hitSlop={6}
                style={({ pressed }) => [styles.orderLink, pressed && { opacity: 0.7 }]}
              >
                <Ionicons name="reorder-three-outline" size={18} color={colors.primaryDark} />
                <Text style={styles.orderLinkText}>Cambiar mi orden</Text>
              </Pressable>
            )}
            {groups.map((g) => (
              <CollapsibleSection
                key={g.key}
                chip={tight}
                title={g.title}
                count={calmCount(g.key, g.items.length)}
                color={g.danger ? colors.danger : undefined}
                collapsed={collapsed.has(g.key)}
                onToggle={() => toggleSection(g.key)}
              >
                {g.items.map(row)}
              </CollapsibleSection>
            ))}
            {mineView && celebrate && others.length === 0 && (
              <DoneCelebration
                count={lists.done.length}
                minutes={todayMinutes}
                streak={streak}
                mascot={mascot}
                prop={celebrationProp(lists.done)}
                onAchievements={() => router.push('/progreso')}
              />
            )}
            {mineView && mineLeft === 0 && others.length === 0 && !celebrate && (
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
            {mineView && mineLeft === 0 && others.length > 0 && (
              <EmptyState
                mascot={mascot ? 'wink' : null}
                title="Lo tuyo está hecho"
                body={`Queda lo que le toca a ${otherNames}.`}
                actions={[{ label: 'Ver todas', onPress: () => setPerson('all') }]}
              />
            )}
            {category !== 'all' && !urgentOnly && groups.length === 0 && (
              <EmptyState
                mascot={mascot ? 'happy' : null}
                title="Nada de este tipo"
                body="Hoy no hay tareas de este tipo por hacer."
                actions={[{ label: 'Ver todo', onPress: () => setCategory('all') }]}
              />
            )}
            {prioOnly && !urgentOnly && category === 'all' && groups.length === 0 && (
              <EmptyState
                mascot={mascot ? 'happy' : null}
                title="Nada priorizado"
                body="Marca una tarea con «Priorizar» en su menú ⋯ para verla aquí."
                actions={[{ label: 'Ver todo', onPress: () => setPrioOnly(false) }]}
              />
            )}
            {urgentOnly && groups.length === 0 && (
              <EmptyState
                mascot={mascot ? 'happy' : null}
                title="Nada urgente"
                body="No hay nada vencido. Lo de hoy sigue en su sitio."
                actions={[{ label: 'Ver todo', onPress: () => setUrgentOnly(false) }]}
              />
            )}
            {!urgentOnly && !mineView && groups.length === 0 && (
              <EmptyState
                mascot={mascot ? 'happy' : null}
                title="Nada pendiente"
                body={
                  person === 'all'
                    ? 'En casa no queda nada para hoy.'
                    : `${personName(person)} no tiene nada pendiente hoy.`
                }
                actions={[{ label: 'Ver lo mío', onPress: () => setPerson('me') }]}
              />
            )}
            {postponed.length > 0 && (
              <CollapsibleSection
                title="Aplazadas"
                count={calmCount('postponed', postponed.length)}
                collapsed={collapsed.has('postponed')}
                onToggle={() => toggleSection('postponed')}
                chip={tight}
              >
                {tight
                  ? groupByDay(postponed, today).map((d) => {
                      const shut = collapsed.has(postponedDayKey(d.day));
                      return (
                        <View key={d.day} style={{ gap: spacing.sm }}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityState={{ expanded: !shut }}
                            accessibilityLabel={`${d.label}, ${d.items.length}`}
                            accessibilityHint={shut ? 'Mostrar' : 'Ocultar'}
                            onPress={() =>
                              setLocal(
                                db,
                                TODAY_COLLAPSED_KEY,
                                toggleDayCollapsed(collapsedSetting, d.day, today),
                              )
                            }
                            hitSlop={{ top: 8, bottom: 8 }}
                            style={styles.dayGroupHeader}
                          >
                            <Text style={[styles.dayGroup, { flex: 1 }]}>
                              {d.label} · {d.items.length}
                            </Text>
                            <Ionicons
                              name={shut ? 'chevron-down' : 'chevron-up'}
                              size={16}
                              color={colors.primaryDark}
                            />
                          </Pressable>
                          {!shut && d.items.map(row)}
                        </View>
                      );
                    })
                  : postponed.map(row)}
              </CollapsibleSection>
            )}
            {lists.done.length > 0 && (
              <CollapsibleSection
                title="Hechas hoy"
                count={lists.done.length}
                collapsed={collapsed.has('done')}
                onToggle={() => toggleSection('done')}
                chip={tight}
              >
                {lists.done.map(row)}
              </CollapsibleSection>
            )}
          </ScrollView>
          {pull.peek}

          <MascotFab
            anchorRef={fabAnchor}
            extended={fabExtended}
            hidden={fabHidden}
            expression={fabExpression}
            items={fabItems({
              urgentRooms: urgentRooms.length,
              urgentTasks: urgentRooms.reduce((n, r) => n + r.tasks.length, 0),
              routinesToday: routinesToday.length,
              timerRunning: activeTimer !== null,
            })}
            onPick={pickFab}
          />
        </View>
      </TwoPane>

      <GroupLinkSheet visible={groupSheet} onClose={() => setGroupSheet(false)} current={group} />
      <GroupShareSheet title={sharing} link={group} onClose={() => setSharing(null)} />
      {chain.element}

      {undo && (
        <Snackbar
          message={undo.message}
          action="Deshacer"
          onAction={() => {
            undo.run();
            setUndo(null);
          }}
          secondary={
            undo.change
              ? {
                  label: 'Cambiar',
                  onPress: () => {
                    const change = undo.change;
                    setUndo(null);
                    change?.();
                  },
                }
              : undefined
          }
        />
      )}

      {quick.snackbar}
      {cost.sheet}
      {who.sheet}
      <OptionSheet
        visible={sheet === 'urgent'}
        title="Hacer lo urgente en"
        options={urgentRooms.map((r) => ({
          value: r.room.id,
          label: r.room.name,
          hint: urgentSummary(r.tasks),
        }))}
        value=""
        onPick={(id) => {
          setSheet(null);
          runUrgent(id);
        }}
        onClose={() => setSheet(null)}
      />
      <OptionSheet
        visible={sheet === 'routine'}
        title="Empezar la rutina"
        options={routinesToday.map((r) => ({
          value: r.id,
          label: r.name,
          hint: `${r.pending.length} ${r.pending.length === 1 ? 'tarea' : 'tareas'} · ~${r.pendingMinutes} min`,
        }))}
        value=""
        onPick={(id) => {
          setSheet(null);
          runRoutine(id);
        }}
        onClose={() => setSheet(null)}
      />
      <OptionSheet
        visible={sheet === 'timer'}
        title="¿Qué vas a cronometrar?"
        options={timerCandidates.map((t) => ({
          value: t.id,
          label: t.title,
          hint: `${t.roomName} · ~${t.estMinutes} min`,
        }))}
        value=""
        onPick={(id) => {
          setSheet(null);
          if (me) beginTimer(id, me.id);
        }}
        onClose={() => setSheet(null)}
      />
      <CatchUpSheet
        key={catchUpItems ? 'open' : 'closed'}
        items={catchUpItems ?? []}
        today={today}
        visible={catchUpItems !== null}
        onConfirm={confirmCatchUp}
        onClose={() => setCatchUpItems(null)}
      />
      <ViewSheet
        visible={sheet === 'sort'}
        onClose={() => setSheet(null)}
        people={
          shared
            ? [
                { value: 'me', label: 'Para mí' },
                { value: 'all', label: 'Todas' },
                ...people
                  .filter((p) => p.id !== me?.id)
                  .map((p) => ({ value: p.id, label: p.name })),
              ]
            : null
        }
        person={todayPersonValue(person) ?? 'me'}
        onPerson={pickPerson}
        urgent={urgentOnly}
        onUrgent={setUrgentOnly}
        prioritizedOnly={prioOnly}
        onPrioritizedOnly={setPrioOnly}
        sorts={TODAY_SORTS.map((o) => ({ value: o.value, label: o.label }))}
        sort={sort}
        onSort={(o) => {
          setLocal(db, TODAY_SORT_KEY, o === 'status' ? null : o);
          // La primera vez, directo a ordenar (0.92, QB1).
          if (o === 'manual' && parseOrder(getLocal(db, TODAY_ORDER_KEY)).length === 0) {
            router.push('/ordenar');
          }
        }}
        density={density}
        onDensity={(d) => setLocal(db, DENSITY_KEY, d)}
        categories={categoryOptions}
        category={category}
        onCategory={setCategory}
        catchUp={catchUpList.length}
        onCatchUp={() => {
          setSheet(null);
          openCatchUp();
        }}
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

      <SkipSheet
        key={skipping?.id ?? 'none'}
        title={skipping?.title ?? null}
        onPick={skip}
        onClose={() => setSkipping(null)}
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
  content: { padding: spacing.lg, paddingBottom: 120, gap: spacing.md },
  selected: { borderRadius: radius.lg, borderWidth: 2, borderColor: colors.primary },
  capCard: {
    backgroundColor: colors.warningSoft,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  capText: { fontSize: 14, lineHeight: 20, color: colors.ink },
  capActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  orderLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    minHeight: 44,
  },
  orderLinkText: { fontSize: 14, fontWeight: '700', color: colors.primaryDark },
  dayGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 32,
    marginTop: spacing.xs,
  },
  dayGroup: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.primaryDark,
  },
  header: { flexDirection: 'row', alignItems: 'center' },
  headerMascot: { width: 36, height: 36, marginRight: spacing.sm },
  headerText: { flex: 1, marginRight: spacing.xs },
  // 0.98.1: iconos más juntos (38 dp, 48+ al tocar con hitSlop) para dejar sitio al saludo y la fecha.
  bell: { width: 38, height: 48, alignItems: 'center', justifyContent: 'center' },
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
  date: { fontSize: 14, color: colors.textSecondary },
  title: {
    fontSize: heading(19),
    lineHeight: heading(24),
    fontFamily: fonts.heading,
    color: colors.ink,
  },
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
