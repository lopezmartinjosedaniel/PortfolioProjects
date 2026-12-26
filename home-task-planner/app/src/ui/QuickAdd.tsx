import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { ISODate } from '@/domain/dates';
import { parseQuickTask, quickWhenLabel, type QuickTask } from '@/domain/quickAdd';

import { DuplicateNotice } from './DuplicateNotice';
import { colors, radius, spacing } from './theme';

export type QuickResult = QuickTask & { roomId: string };

/**
 * «Añadir tarea…» (espec. HU4.7): se escribe la tarea con su frecuencia y su habitación en una
 * frase y se crea con valores por defecto. Debajo dice lo que ha entendido; «Más opciones»
 * abre el formulario con eso ya puesto.
 */
export function QuickAdd({
  rooms,
  defaultRoomId,
  today,
  onAdd,
  onMore,
  duplicateOf,
}: {
  rooms: { id: string; name: string }[];
  defaultRoomId: string;
  today: ISODate;
  onAdd: (task: QuickResult) => void;
  onMore: (task: QuickResult) => void;
  /** Tarea parecida ya existente en esa habitación (aviso de duplicado, 0.37). */
  duplicateOf?: (title: string, roomId: string) => { title: string; roomName: string } | null;
}) {
  const [text, setText] = useState('');
  const parsed = parseQuickTask(text, today, rooms);
  const task: QuickResult = { ...parsed, roomId: parsed.roomId ?? defaultRoomId };
  const room = rooms.find((r) => r.id === task.roomId);
  const ready = task.title.length > 0 && !!room;
  const dup = ready ? (duplicateOf?.(task.title, task.roomId) ?? null) : null;
  const add = () => {
    if (!ready) return;
    onAdd(task);
    setText('');
  };

  return (
    <View style={styles.box}>
      <View style={styles.row}>
        <TextInput
          accessibilityLabel="Añadir tarea"
          accessibilityHint="Escribe la tarea y, si quieres, cada cuánto y dónde: «Regar las plantas cada 3 días en la terraza»"
          value={text}
          onChangeText={setText}
          placeholder="Añadir tarea… (p. ej. «Regar cada 3 días»)"
          placeholderTextColor={colors.textSecondary}
          returnKeyType="done"
          onSubmitEditing={add}
          maxLength={120}
          style={styles.input}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Añadir"
          accessibilityState={{ disabled: !ready }}
          disabled={!ready}
          onPress={add}
          hitSlop={6}
          style={[
            styles.add,
            !ready && {
              backgroundColor: colors.disabledBg,
              borderWidth: 1,
              borderColor: colors.border,
            },
          ]}
        >
          <Ionicons name="add" size={24} color={ready ? colors.surface : colors.disabledText} />
        </Pressable>
      </View>
      {text.trim().length > 0 && (
        <View style={styles.preview}>
          <Text style={styles.previewText} accessibilityLiveRegion="polite">
            {task.title ? `«${task.title}»` : 'Falta el nombre'} · {quickWhenLabel(task, today)}
            {room ? ` · ${room.name}` : ''}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onMore(task);
              setText('');
            }}
            hitSlop={8}
          >
            <Text style={styles.more}>Más opciones</Text>
          </Pressable>
        </View>
      )}
      {dup && <DuplicateNotice title={dup.title} roomName={dup.roomName} />}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    fontSize: 15,
    color: colors.ink,
  },
  add: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  previewText: { flex: 1, fontSize: 13, color: colors.inkMuted },
  more: { fontSize: 14, fontWeight: '700', color: colors.primary },
});
