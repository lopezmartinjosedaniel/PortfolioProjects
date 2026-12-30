import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  BackHandler,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { db } from '@/db/client';
import { useChat, useMascotOn, useMembers, useTaskViews } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import { acceptRequest, cancelRequest, claimTask, declineRequest } from '@/db/requests';
import type { TaskView } from '@/db/views';
import { CHAT_SEEN_KEY } from '@/domain/chat';
import { formatRelativeDay } from '@/domain/dates';
import {
  allowed,
  deleteMeans,
  householdNoticeKey,
  mark,
  requestNoticeKey,
  snoozeOptions,
  unmark,
  visibility,
  type NoticeAction,
  type NoticeKind,
  type NoticeMarks,
} from '@/domain/inboxActions';
import { hapticDone, hapticTick, hapticUndo } from '@/lib/haptics';
import { markInboxSeen, saveInboxMarks, useInbox } from '@/lib/useInbox';
import { useNow } from '@/lib/useNow';
import { useToday } from '@/lib/useToday';
import { clearMessagesNotice } from '@/notifications/messageNotices';
import { setThreadOpen } from '@/notifications/MessagesBridge';
import { syncSoon } from '@/sync/manager';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button, Card, EmptyState, SectionTitle } from '@/ui/components';
import { alertSheet } from '@/ui/confirm';
import { MemberBadge } from '@/ui/MemberBadge';
import { MessagesThread } from '@/ui/MessagesThread';
import { Segmented } from '@/ui/Segmented';
import { Snackbar } from '@/ui/Snackbar';
import { SwipeNotice } from '@/ui/SwipeNotice';
import { colors, spacing } from '@/ui/theme';

const STATUS_TEXT = {
  accepted: 'ha aceptado',
  declined: 'no puede hacer',
  expired: 'no respondió a tiempo:',
  taken: 'hace por ti',
} as const;

function hoursLeft(expiresAt: string, now: number): string {
  const h = Math.max(0, Math.round((new Date(expiresAt).getTime() - now) / 3600_000));
  return h <= 1 ? 'caduca en menos de una hora' : `caduca en ${h} h`;
}

/** Un aviso de la pantalla, con lo que hace falta para sus acciones. */
type Notice = {
  key: string;
  kind: NoticeKind;
  /** Lo que lee TalkBack y lo que sale en «Archivados». */
  label: string;
  requestId?: string;
  /** Cuándo caduca una petición que te hacen: aplazar no pasa de ahí. */
  cap?: string;
  body: ReactNode;
};

type Undo = { message: string; before: NoticeMarks | null };

/**
 * Peticiones y avisos (espec. HU6.5). Desde la 0.78 (HU6.5.1) cada aviso se desliza: a la
 * derecha se archiva y a la izquierda se aplaza. Mantenerlo pulsado lo selecciona y la cabecera
 * pasa a ✕ · recuento · seleccionar todo · archivar · aplazar · eliminar.
 */
export default function Peticiones() {
  const mascot = useMascotOn();
  const today = useToday();
  const { views } = useTaskViews(today);
  const people = useMembers();
  const inbox = useInbox();
  const meId = inbox.meId;
  const marks = inbox.marks;
  const byId = new Map(views.map((v) => [v.id, v]));
  const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? 'Alguien';
  const personOf = (id: string) => people.find((p) => p.id === id);
  const now = useNow(60_000);
  const at = new Date(now);

  // Mensajes del hogar (0.104, CH1): una pestaña aquí, si el hogar los tiene encendidos.
  const params = useLocalSearchParams<{ tab?: string; task?: string }>();
  const chat = useChat();
  const [tab, setTab] = useState<'avisos' | 'mensajes'>(
    params.tab === 'mensajes' ? 'mensajes' : 'avisos',
  );
  // Si se vuelve a abrir con «Hablar de esta tarea», se pasa a «Mensajes».
  const asked = `${params.tab ?? ''}:${params.task ?? ''}`;
  const [lastAsked, setLastAsked] = useState(asked);
  if (asked !== lastAsked) {
    setLastAsked(asked);
    if (params.tab === 'mensajes') setTab('mensajes');
  }
  const inThread = chat.visible && tab === 'mensajes';
  const lastMessage = chat.list.at(-1)?.createdAt ?? '';
  useEffect(() => {
    if (!inThread) return;
    setThreadOpen(true);
    clearMessagesNotice();
    setLocal(db, CHAT_SEEN_KEY, new Date().toISOString());
    return () => setThreadOpen(false);
  }, [inThread, lastMessage]);

  const [selected, setSelected] = useState<string[]>([]);
  const [snoozing, setSnoozing] = useState<Notice[] | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selecting = selected.length > 0;

  // Al salir de la pantalla, lo que se ha visto deja de contar en el indicador.
  useFocusEffect(useCallback(() => () => markInboxSeen(), []));

  // Con la selección en marcha, «atrás» la cancela en lugar de salir.
  useEffect(() => {
    if (!selecting) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setSelected([]);
      return true;
    });
    return () => sub.remove();
  }, [selecting]);
  useEffect(() => () => clearTimeout(undoTimer.current ?? undefined), []);

  const act = (fn: () => void) => {
    fn();
    syncSoon(300);
  };
  const taskLine = (t: TaskView | undefined) =>
    t ? `${t.roomName} · ~${t.estMinutes} min · toca ${formatRelativeDay(t.due, today)}` : '';

  // ── Los avisos, por secciones ─────────────────────────────────────────
  const incoming: Notice[] = inbox.all.incoming.map((r) => {
    const t = byId.get(r.taskId);
    const from = personOf(r.fromMemberId);
    const text = `${nameOf(r.fromMemberId)} te pide «${t?.title ?? 'una tarea'}»`;
    return {
      key: requestNoticeKey(r.id, r.status),
      kind: 'pide',
      label: `${text}. ${taskLine(t)}. ${hoursLeft(r.expiresAt, now)}`,
      requestId: r.id,
      cap: r.expiresAt,
      body: (
        <Card style={styles.card}>
          <View style={styles.row}>
            {from && <MemberBadge who={{ name: from.name, color: from.color }} size={32} />}
            <View style={{ flex: 1 }}>
              <Text style={styles.strong}>{text}</Text>
              <Text style={styles.help}>{taskLine(t)}</Text>
              <Text style={styles.help}>{hoursLeft(r.expiresAt, now)}</Text>
            </View>
          </View>
          <View style={styles.row}>
            <Button
              label="Aceptar"
              style={{ flex: 1 }}
              onPress={() => act(() => acceptRequest(db, r.id, new Date()))}
            />
            <Button
              label="No puedo"
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => act(() => declineRequest(db, r.id, new Date()))}
            />
          </View>
          <Text style={styles.help}>
            Si no puedes, o no respondes en 24 h, queda pendiente del hogar para quien pueda.
          </Text>
        </Card>
      ),
    };
  });

  const household: Notice[] = views
    .filter((v) => v.openToAll && !v.doneTodayId)
    .map((t) => ({
      key: householdNoticeKey(t.id, t.due),
      kind: 'hogar',
      label: `Pendiente del hogar: ${t.title}. ${taskLine(t)}`,
      body: (
        <Card style={styles.row}>
          <MemberBadge who="household" />
          <Pressable
            accessibilityRole="button"
            style={{ flex: 1 }}
            onPress={() => router.push({ pathname: '/tarea/[id]', params: { id: t.id } })}
          >
            <Text style={styles.strong}>{t.title}</Text>
            <Text style={styles.help}>{taskLine(t)}</Text>
          </Pressable>
          {meId && (
            <Button
              label="La hago yo"
              variant="secondary"
              onPress={() => act(() => claimTask(db, t.id, meId, new Date()))}
            />
          )}
        </Card>
      ),
    }));

  const outgoing: Notice[] = inbox.all.outgoing.map((r) => {
    const t = byId.get(r.taskId);
    const wait = `Esperando a ${nameOf(r.toMemberId)} · ${hoursLeft(r.expiresAt, now)}`;
    return {
      key: requestNoticeKey(r.id, r.status),
      kind: 'pedido',
      label: `Has pedido «${t?.title ?? 'una tarea'}». ${wait}`,
      requestId: r.id,
      body: (
        <Card style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.strong}>{t?.title ?? 'Tarea'}</Text>
            <Text style={styles.help}>{wait}. Mientras, sigue siendo tuya.</Text>
          </View>
          <Button
            label="Retirar"
            variant="secondary"
            onPress={() => act(() => cancelRequest(db, r.id, new Date()))}
          />
        </Card>
      ),
    };
  });

  const updates: Notice[] = inbox.all.updates.map((r) => {
    const t = byId.get(r.taskId);
    const status = r.status as keyof typeof STATUS_TEXT;
    const title = `«${t?.title ?? 'la tarea'}»`;
    // «La hago yo» (0.83): «Ana hace «Fregar» por ti».
    const text =
      status === 'taken'
        ? `${nameOf(r.toMemberId)} hace ${title} por ti`
        : `${nameOf(r.toMemberId)} ${STATUS_TEXT[status]} ${title}`;
    const after =
      status === 'taken'
        ? 'Ya no está en tus tareas.'
        : status === 'accepted'
          ? 'Ahora es suya.'
          : 'Ha quedado pendiente del hogar.';
    const when = r.respondedAt
      ? new Date(r.respondedAt).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })
      : '';
    return {
      key: requestNoticeKey(r.id, r.status),
      kind: 'nov',
      label: `${text}. ${after} ${when}`,
      body: (
        <Card style={styles.row}>
          <View
            style={[
              styles.dot,
              {
                backgroundColor:
                  status === 'accepted' || status === 'taken' ? colors.primary : colors.vacation,
              },
            ]}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.body}>{text}</Text>
            <Text style={styles.help}>
              {after} {when}
            </Text>
          </View>
        </Card>
      ),
    };
  });

  const sections = [
    { title: 'Te piden', color: colors.primaryDark, list: incoming },
    { title: 'Pendientes del hogar', color: undefined, list: household },
    { title: 'Has pedido', color: undefined, list: outgoing },
    { title: 'Novedades', color: undefined, list: updates },
  ];
  const everything = sections.flatMap((s) => s.list);
  const live = (n: Notice) => visibility(marks, n.key, at) === 'live';
  const liveAll = everything.filter(live);
  const archived = everything.filter((n) => visibility(marks, n.key, at) === 'archived');
  const snoozed = everything.filter(
    (n) => marks[n.key]?.action === 'snooze' && visibility(marks, n.key, at) === 'hidden',
  ).length;
  const [archOpen, setArchOpen] = useState(false);

  // ── Acciones ──────────────────────────────────────────────────────────
  const remember = (message: string, before: NoticeMarks | null) => {
    clearTimeout(undoTimer.current ?? undefined);
    setUndo({ message, before });
    undoTimer.current = setTimeout(() => setUndo(null), 5000);
  };
  const plural = (n: number, one: string) => (n === 1 ? one : `${n} avisos: ${one.toLowerCase()}`);

  const apply = (list: Notice[], action: NoticeAction, until?: Date, whenLabel?: string) => {
    if (!list.length) return;
    const before = marks;
    saveInboxMarks(
      mark(
        marks,
        list.map((n) => n.key),
        action,
        new Date(),
        until,
      ),
    );
    setSelected([]);
    hapticDone();
    const verb =
      action === 'archive'
        ? 'Archivado'
        : action === 'snooze'
          ? `Aplazado hasta ${whenLabel ?? 'más tarde'}`
          : 'Eliminado';
    remember(plural(list.length, verb), before);
  };

  const archive = (list: Notice[]) =>
    apply(
      list.filter((n) => allowed(n.kind, 'archive')),
      'archive',
    );

  const snooze = (list: Notice[]) => {
    if (list.length) setSnoozing(list);
  };

  const remove = (list: Notice[]) => {
    const ok = list.filter((n) => allowed(n.kind, 'delete'));
    if (!ok.length) return;
    const declines = ok.filter((n) => deleteMeans(n.kind) === 'decline');
    const cancels = ok.filter((n) => deleteMeans(n.kind) === 'cancel');
    const plain = ok.filter((n) => deleteMeans(n.kind) === null);
    const run = () => {
      if (declines.length || cancels.length)
        act(() => {
          const d = new Date();
          declines.forEach((n) => n.requestId && declineRequest(db, n.requestId, d));
          cancels.forEach((n) => n.requestId && cancelRequest(db, n.requestId, d));
        });
      if (plain.length) apply(plain, 'delete');
      else {
        setSelected([]);
        hapticDone();
        remember(declines.length ? 'Has respondido «No puedo»' : 'Petición retirada', null);
      }
    };
    if (!declines.length && !cancels.length) return run();
    const title = declines.length ? '¿Responder «No puedo»?' : '¿Retirar la petición?';
    const message = [
      declines.length
        ? 'Eliminar una petición que te hacen es decir que no puedes: quien la pidió lo verá y la tarea quedará pendiente del hogar.'
        : '',
      cancels.length
        ? 'Eliminar lo que has pedido retira la petición: la otra persona deja de verla y la tarea sigue siendo tuya.'
        : '',
    ]
      .filter(Boolean)
      .join(' ');
    alertSheet(title, message, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: declines.length ? 'Eliminar y responder «No puedo»' : 'Eliminar y retirar',
        style: 'destructive',
        onPress: run,
      },
    ]);
  };

  const toggle = (key: string) => {
    setSelected((s) => {
      const next = s.includes(key) ? s.filter((k) => k !== key) : [...s, key];
      if (!s.length && next.length) hapticTick(true);
      return next;
    });
  };
  const picked = liveAll.filter((n) => selected.includes(n.key));
  // Lo que sale de la lista mientras está seleccionado (p. ej. caduca) deja de estarlo.
  if (selecting && picked.length !== selected.length) setSelected(picked.map((n) => n.key));

  useEffect(() => {
    if (selecting)
      AccessibilityInfo.announceForAccessibility(
        selected.length === 1 ? '1 seleccionado' : `${selected.length} seleccionados`,
      );
  }, [selecting, selected.length]);

  const headerBtn = (
    icon: keyof typeof Ionicons.glyphMap,
    label: string,
    onPress: () => void,
    disabled = false,
  ) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.headerBtn, disabled && { opacity: 0.35 }]}
    >
      <Ionicons name={icon} size={24} color={colors.surface} />
    </Pressable>
  );

  const cap = snoozing
    ?.map((n) => n.cap)
    .filter((c): c is string => !!c)
    .sort()[0];
  const options = snoozeOptions(new Date(now), cap ? new Date(cap) : undefined);
  const timeOf = (d: Date) => d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen
        options={
          selecting
            ? {
                headerStyle: { backgroundColor: colors.primaryDark },
                headerTintColor: colors.surface,
                headerBackVisible: false,
                headerLeft: () =>
                  headerBtn('close', 'Cancelar la selección', () => setSelected([])),
                headerTitle: () => (
                  <Text
                    style={styles.headerCount}
                    accessibilityLabel={
                      selected.length === 1 ? '1 seleccionado' : `${selected.length} seleccionados`
                    }
                  >
                    {selected.length}
                  </Text>
                ),
                headerRight: () => (
                  <View style={styles.headerActions}>
                    {headerBtn('checkbox-outline', 'Seleccionar todo', () =>
                      setSelected(liveAll.map((n) => n.key)),
                    )}
                    {headerBtn(
                      'archive-outline',
                      'Archivar',
                      () => archive(picked),
                      !picked.some((n) => allowed(n.kind, 'archive')),
                    )}
                    {headerBtn('alarm-outline', 'Aplazar', () => snooze(picked))}
                    {headerBtn(
                      'trash-outline',
                      'Eliminar',
                      () => remove(picked),
                      !picked.some((n) => allowed(n.kind, 'delete')),
                    )}
                  </View>
                ),
              }
            : {
                headerStyle: undefined,
                headerTintColor: undefined,
                headerBackVisible: true,
                headerLeft: undefined,
                headerTitle: 'Peticiones y avisos',
                headerRight: undefined,
              }
        }
      />
      {chat.visible && !selecting && (
        <View style={styles.tabs}>
          <Segmented
            label="Qué ver"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'avisos', label: 'Peticiones' },
              {
                value: 'mensajes',
                label:
                  chat.unread > 0
                    ? `Mensajes · ${chat.unread > 9 ? '9+' : chat.unread}`
                    : 'Mensajes',
              },
            ]}
          />
        </View>
      )}
      {inThread ? (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="height">
          <MessagesThread
            list={chat.list}
            views={views}
            days={chat.days ?? 90}
            initialTaskId={params.task ?? null}
          />
        </KeyboardAvoidingView>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {liveAll.length === 0 && (
            <EmptyState
              mascot={mascot ? 'happy' : null}
              title="Nada pendiente"
              body={
                snoozed
                  ? 'Lo que has aplazado volverá a su hora.'
                  : 'Aquí verás lo que te pidan, lo que pidas y las tareas que se quedan para quien pueda. Para pedir una tarea tuya, ábrela y toca «Pedir a otra persona».'
              }
            />
          )}

          {liveAll.length > 0 && !selecting && (
            <Text style={styles.help}>
              Desliza un aviso a la derecha para archivarlo o a la izquierda para aplazarlo. Mantén
              pulsado para elegir varios.
            </Text>
          )}

          {sections.map((s) => {
            const list = s.list.filter(live);
            if (!list.length) return null;
            return (
              <View key={s.title} style={styles.section}>
                <SectionTitle color={s.color}>
                  {s.title} · {list.length}
                </SectionTitle>
                {list.map((n) => (
                  <SwipeNotice
                    key={n.key}
                    label={n.label}
                    canArchive={allowed(n.kind, 'archive')}
                    canDelete={allowed(n.kind, 'delete')}
                    onArchive={() => archive([n])}
                    onSnooze={() => snooze([n])}
                    onDelete={() => remove([n])}
                    selecting={selecting}
                    selected={selected.includes(n.key)}
                    onSelect={() => toggle(n.key)}
                  >
                    {n.body}
                  </SwipeNotice>
                ))}
              </View>
            );
          })}

          {snoozed > 0 && (
            <Text style={styles.help}>
              {snoozed === 1 ? '1 aviso aplazado' : `${snoozed} avisos aplazados`}: volverán a su
              hora y sonará la campana.
            </Text>
          )}

          {archived.length > 0 && (
            <View style={styles.section}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: archOpen }}
                onPress={() => setArchOpen((o) => !o)}
                style={styles.archHead}
              >
                <SectionTitle>Archivados · {archived.length}</SectionTitle>
                <Ionicons
                  name={archOpen ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={colors.inkMuted}
                />
              </Pressable>
              {archOpen &&
                archived.map((n) => (
                  <Card key={n.key} style={styles.archived}>
                    <Text style={[styles.body, { flex: 1 }]} numberOfLines={2}>
                      {n.label}
                    </Text>
                    <Button
                      label="Devolver"
                      variant="secondary"
                      onPress={() => {
                        saveInboxMarks(unmark(marks, [n.key]));
                        hapticUndo();
                      }}
                    />
                  </Card>
                ))}
              {archOpen && (
                <Text style={styles.help}>Lo archivado se borra solo a los 14 días.</Text>
              )}
            </View>
          )}
        </ScrollView>
      )}

      <BottomSheet visible={!!snoozing} onClose={() => setSnoozing(null)}>
        <Text style={styles.sheetTitle} accessibilityRole="header">
          Aplazar hasta…
        </Text>
        {options.map((o) => (
          <Pressable
            key={o.label}
            accessibilityRole="button"
            onPress={() => {
              const list = snoozing ?? [];
              setSnoozing(null);
              apply(list, 'snooze', o.until, `${o.label.toLowerCase()} (${timeOf(o.until)})`);
            }}
            style={styles.option}
          >
            <Text style={styles.optionLabel}>{o.label}</Text>
            <Text style={styles.help}>{timeOf(o.until)}</Text>
          </Pressable>
        ))}
        {cap && (
          <Text style={styles.help}>
            La petición caduca {formatRelativeDay(cap.slice(0, 10), today)} a las{' '}
            {timeOf(new Date(cap))}: volverá antes de que caduque.
          </Text>
        )}
      </BottomSheet>

      {undo && (
        <Snackbar
          message={undo.message}
          action={undo.before ? 'Deshacer' : 'Vale'}
          onAction={() => {
            if (undo.before) {
              saveInboxMarks(undo.before);
              hapticUndo();
            }
            setUndo(null);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 100 },
  section: { gap: spacing.sm },
  card: { gap: spacing.md, borderLeftWidth: 5, borderLeftColor: colors.primary },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  strong: { fontSize: 15, fontWeight: '700', color: colors.ink },
  body: { fontSize: 14, color: colors.ink },
  help: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  dot: { width: 10, height: 10, borderRadius: 5 },
  archived: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, opacity: 0.8 },
  archHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  headerBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  headerActions: { flexDirection: 'row' },
  headerCount: { fontSize: 20, fontWeight: '700', color: colors.surface },
  sheetTitle: { fontSize: 19, fontWeight: '800', color: colors.ink, marginBottom: spacing.sm },
  option: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
  },
  optionLabel: { fontSize: 16, color: colors.ink },
});
