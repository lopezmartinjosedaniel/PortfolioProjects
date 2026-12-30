import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useContext, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { db } from '@/db/client';
import { useAllMembers, useGroupLink, useMe } from '@/db/hooks';
import { canDeleteMessage, deleteMessage, sendMessage } from '@/db/messages';
import type { TaskView } from '@/db/views';
import { authorName, deletedLabel, MESSAGE_MAX } from '@/domain/chat';
import { GROUP_APP_NAME } from '@/domain/groupChat';
import { hapticDone, hapticTick } from '@/lib/haptics';
import { useKeyboardHeight } from '@/lib/useKeyboardHeight';
import { syncSoon } from '@/sync/manager';

import { BottomSheet } from './BottomSheet';
import { Chip } from './components';
import { alertSheet } from './confirm';
import { openGroup } from './GroupChat';
import { colors, radius, spacing } from './theme';

type Message = {
  id: string;
  memberId: string;
  body: string;
  taskId: string | null;
  createdAt: string;
  deletedAt: string | null;
  deletedBy: string | null;
};

const timeOf = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  return sameDay
    ? d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
};

/**
 * Hilo del hogar (0.104, lienzo de UX 43). Mensajes de texto y tarjetas de tarea; sin fotos.
 * Mantén pulsado un mensaje para borrarlo (el tuyo) u ocultarlo (si administras).
 */
export function MessagesThread({
  list,
  views,
  days,
  initialTaskId,
}: {
  list: Message[];
  views: TaskView[];
  days: number;
  /** Tarea con la que se abre el cuadro de escribir («Hablar de esta tarea»). */
  initialTaskId?: string | null;
}) {
  const me = useMe();
  // Sin esto, la barra de navegación de Android tapa el cuadro de escribir (0.104.1).
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  // Con el teclado abierto, el cuadro sube su altura: la ventana no se encoge (0.104.2).
  const keyboard = useKeyboardHeight();
  const people = useAllMembers();
  const group = useGroupLink();
  const [text, setText] = useState('');
  const [taskId, setTaskId] = useState<string | null>(initialTaskId ?? null);
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState('');
  const listRef = useRef<FlatList<Message>>(null);
  const byTask = useMemo(() => new Map(views.map((v) => [v.id, v])), [views]);
  const shown = useMemo(() => [...list].reverse(), [list]);

  const [lastInitial, setLastInitial] = useState(initialTaskId);
  if (initialTaskId !== lastInitial) {
    setLastInitial(initialTaskId);
    if (initialTaskId) setTaskId(initialTaskId);
  }

  const nameOf = (id: string) => authorName(people.find((p) => p.id === id));

  const send = () => {
    try {
      sendMessage(db, text, taskId, new Date());
      setText('');
      setTaskId(null);
      hapticDone();
      syncSoon(300);
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
    } catch (e) {
      alertSheet('No se pudo enviar', e instanceof Error ? e.message : undefined);
    }
  };

  const onLong = (m: Message) => {
    if (m.deletedAt || !canDeleteMessage(db, m.memberId)) return;
    const mine = m.memberId === me?.id;
    hapticTick(true);
    alertSheet(mine ? 'Borrar tu mensaje' : 'Ocultar este mensaje', undefined, [
      {
        text: mine ? 'Borrar para todo el hogar' : 'Ocultar para todo el hogar',
        style: 'destructive',
        onPress: () => {
          deleteMessage(db, m.id, new Date());
          syncSoon(300);
        },
      },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  const card = (id: string, inBubble: boolean) => {
    const v = byTask.get(id);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={v ? `Tarea: ${v.title}, ${v.roomName}` : 'Tarea que ya no está'}
        disabled={!v}
        onPress={() => router.push({ pathname: '/tarea/[id]', params: { id } })}
        style={[styles.card, inBubble && styles.cardInBubble]}
      >
        <Ionicons name="checkbox-outline" size={18} color={colors.primaryDark} />
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle} numberOfLines={2}>
            {v?.title ?? 'Tarea que ya no está'}
          </Text>
          {v && <Text style={styles.cardRoom}>{v.roomName}</Text>}
        </View>
      </Pressable>
    );
  };

  const matches = views
    .filter((v) => !query.trim() || v.title.toLowerCase().includes(query.trim().toLowerCase()))
    .slice(0, 40);
  const left = MESSAGE_MAX - text.length;

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        ref={listRef}
        inverted={shown.length > 0}
        data={shown}
        keyExtractor={(m) => m.id}
        contentContainerStyle={styles.list}
        ListFooterComponent={
          <View style={styles.intro}>
            <Text style={styles.help}>
              Solo el hogar ve estos mensajes, con el nombre que tenéis en Hogarín: nadie ve tu
              teléfono. Se borran solos a los {days} días.
            </Text>
            {group && (
              <Chip
                label={`Abrir el grupo de ${GROUP_APP_NAME[group.app]}`}
                selected={false}
                onPress={() => void openGroup(group)}
              />
            )}
          </View>
        }
        ListEmptyComponent={
          <Text style={[styles.help, styles.empty]}>
            Aún no hay mensajes. Escribe para organizar las tareas o el reparto, o toca «Tarea» para
            hablar de una en concreto.
          </Text>
        }
        renderItem={({ item: m }) => {
          const mine = m.memberId === me?.id;
          return (
            <Pressable
              accessibilityRole="text"
              accessibilityActions={
                !m.deletedAt && canDeleteMessage(db, m.memberId)
                  ? [{ name: 'longpress', label: mine ? 'Borrar' : 'Ocultar' }]
                  : undefined
              }
              onAccessibilityAction={() => onLong(m)}
              onLongPress={() => onLong(m)}
              accessibilityLabel={
                m.deletedAt
                  ? deletedLabel(m)
                  : `${mine ? 'Tú' : nameOf(m.memberId)}, ${timeOf(m.createdAt)}: ${m.body}`
              }
              accessibilityHint={
                !m.deletedAt && canDeleteMessage(db, m.memberId)
                  ? mine
                    ? 'Mantén pulsado para borrarlo'
                    : 'Mantén pulsado para ocultarlo'
                  : undefined
              }
              style={[styles.row, mine && styles.rowMine]}
            >
              <View
                style={[
                  styles.bubble,
                  mine ? styles.bubbleMine : styles.bubbleOther,
                  // Con tarea, el bocadillo tiene ancho fijo: si no, se ajusta a un texto corto
                  // y recorta la tarjeta (0.104.4).
                  m.taskId && !m.deletedAt && styles.bubbleWithTask,
                ]}
              >
                {!mine && <Text style={styles.author}>{nameOf(m.memberId)}</Text>}
                {m.deletedAt ? (
                  <Text style={styles.deleted}>{deletedLabel(m)}</Text>
                ) : (
                  <>
                    {m.taskId && card(m.taskId, true)}
                    <Text style={styles.body}>{m.body}</Text>
                  </>
                )}
                <Text style={styles.time}>{timeOf(m.createdAt)}</Text>
              </View>
            </Pressable>
          );
        }}
      />

      <View style={[styles.composer, { paddingBottom: spacing.sm + bottomInset + keyboard }]}>
        {taskId && (
          <View style={styles.attached}>
            <View style={{ flex: 1 }}>{card(taskId, false)}</View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Quitar la tarea"
              hitSlop={8}
              onPress={() => setTaskId(null)}
            >
              <Ionicons name="close-circle" size={22} color={colors.inkMuted} />
            </Pressable>
          </View>
        )}
        <View style={styles.inputRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Hablar de una tarea"
            onPress={() => setPicking(true)}
            style={styles.taskBtn}
          >
            <Ionicons name="add" size={18} color={colors.primaryDark} />
            <Text style={styles.taskBtnText}>Tarea</Text>
          </Pressable>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Escribe al hogar…"
            placeholderTextColor={colors.inkMuted}
            accessibilityLabel="Mensaje para el hogar"
            maxLength={MESSAGE_MAX}
            multiline
            style={styles.input}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Enviar"
            accessibilityState={{ disabled: !text.trim() }}
            disabled={!text.trim()}
            onPress={send}
            style={[styles.send, !text.trim() && { opacity: 0.4 }]}
          >
            <Ionicons name="send" size={20} color={colors.onAccent} />
          </Pressable>
        </View>
        {left <= 100 && (
          <Text style={styles.counter} accessibilityLiveRegion="polite">
            Quedan {left} caracteres
          </Text>
        )}
      </View>

      <BottomSheet visible={picking} onClose={() => setPicking(false)}>
        {/* La lista encoge para que, con el teclado abierto, se vean los resultados (0.104.3). */}
        <View style={{ gap: spacing.sm, flexShrink: 1 }}>
          <Text style={styles.sheetTitle} accessibilityRole="header">
            ¿De qué tarea quieres hablar?
          </Text>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar una tarea"
            placeholderTextColor={colors.inkMuted}
            accessibilityLabel="Buscar una tarea"
            style={styles.search}
          />
          <FlatList
            data={matches}
            keyExtractor={(v) => v.id}
            style={{ maxHeight: 360, flexShrink: 1 }}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item: v }) => (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setTaskId(v.id);
                  setPicking(false);
                  setQuery('');
                }}
                style={styles.pickRow}
              >
                <Text style={styles.cardTitle}>{v.title}</Text>
                <Text style={styles.cardRoom}>{v.roomName}</Text>
              </Pressable>
            )}
          />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, gap: spacing.sm },
  intro: { gap: spacing.sm, paddingBottom: spacing.md, alignItems: 'flex-start' },
  help: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  empty: { textAlign: 'center', paddingVertical: spacing.xl },
  row: { flexDirection: 'row', justifyContent: 'flex-start' },
  rowMine: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '85%', borderRadius: radius.lg, padding: spacing.md, gap: spacing.xs },
  bubbleWithTask: { width: '85%' },
  bubbleMine: { backgroundColor: colors.primarySoft, borderBottomRightRadius: radius.sm },
  bubbleOther: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: radius.sm,
  },
  author: { fontSize: 13, fontWeight: '700', color: colors.primaryDark },
  body: { fontSize: 15, color: colors.ink, lineHeight: 21 },
  deleted: { fontSize: 14, color: colors.inkMuted, fontStyle: 'italic' },
  time: { fontSize: 11, color: colors.inkMuted, alignSelf: 'flex-end' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    minHeight: 44,
  },
  cardInBubble: { marginBottom: spacing.xs },
  cardTitle: { fontSize: 14, fontWeight: '600', color: colors.ink },
  cardRoom: { fontSize: 12, color: colors.textSecondary },
  composer: {
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    backgroundColor: colors.surface,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  attached: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  taskBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  taskBtnText: { color: colors.primaryDark, fontWeight: '600', fontSize: 14 },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.track,
    color: colors.ink,
    fontSize: 15,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  counter: { fontSize: 12, color: colors.textSecondary, textAlign: 'right' },
  sheetTitle: { fontSize: 18, fontWeight: '700', color: colors.ink },
  search: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.track,
    color: colors.ink,
  },
  pickRow: {
    minHeight: 48,
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
});
