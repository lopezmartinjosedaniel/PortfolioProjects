import { useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import {
  bulkCategory,
  bulkDelete,
  bulkFrequency,
  bulkMode,
  bulkRoom,
  type BulkResult,
} from '@/db/bulk';
import { useMembers, useRooms } from '@/db/hooks';
import { frequencyLabel } from '@/domain/schedule';
import { useToday } from '@/lib/useToday';

import { CategorySheet } from './CategorySheet';
import { alertSheet } from './confirm';
import { OptionSheet } from './OptionSheet';
import { colors, spacing } from './theme';
import { showUndo } from './undoToast';

type Menu = 'menu' | 'freq' | 'who' | 'type' | 'room' | null;
const FREQS = [1, 2, 3, 7, 14, 30, 60, 90];

const plural = (n: number) => (n === 1 ? '1 tarea' : `${n} tareas`);

/** Lo que se dice tras un cambio en bloque (y se anuncia con TalkBack). */
export function bulkMessage(r: BulkResult): string {
  const done = r.changed === 1 ? '1 tarea cambiada' : `${r.changed} tareas cambiadas`;
  if (!r.skipped) return done;
  return `${done}; ${plural(r.skipped)} no ${r.skipped === 1 ? 'admite' : 'admiten'} este cambio`;
}

/**
 * Barra de «N elegidas · Cambiar…» (0.92, QB3) y sus hojas: cada cuánto, a quién le toca, tipo,
 * habitación o eliminar. Al terminar llama a `onDone` (que vacía la selección).
 */
export function BulkBar({
  selected,
  onDone,
  onCancel,
}: {
  selected: string[];
  onDone: () => void;
  onCancel: () => void;
}) {
  const [menu, setMenu] = useState<Menu>(null);
  const [result, setResult] = useState<string | null>(null);
  const people = useMembers();
  const rooms = useRooms();
  const today = useToday();
  const n = selected.length;
  const finish = (r: BulkResult) => {
    const msg = bulkMessage(r);
    setMenu(null);
    setResult(msg);
    AccessibilityInfo.announceForAccessibility(msg);
    onDone();
  };
  const remove = () => {
    setMenu(null);
    alertSheet(
      `Eliminar ${plural(n)}`,
      'Se conserva su historial y las puedes recuperar durante 30 días.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            const undo = bulkDelete(db, selected, new Date());
            onDone();
            showUndo(`${n === 1 ? 'Eliminada 1 tarea' : `Eliminadas ${n} tareas`}`, undo);
          },
        },
      ],
    );
  };

  return (
    <>
      {result && n === 0 && (
        <Text style={styles.result} accessibilityLiveRegion="polite">
          {result}
        </Text>
      )}
      {n > 0 && (
        <View style={styles.bar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dejar de elegir"
            onPress={onCancel}
            hitSlop={8}
            style={styles.action}
          >
            <Text style={styles.cancel}>Cancelar</Text>
          </Pressable>
          <Text style={styles.count} accessibilityLiveRegion="polite">
            {n === 1 ? '1 elegida' : `${n} elegidas`}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Cambiar ${plural(n)}`}
            onPress={() => {
              setResult(null);
              setMenu('menu');
            }}
            hitSlop={8}
            style={styles.action}
          >
            <Text style={styles.change}>Cambiar…</Text>
          </Pressable>
        </View>
      )}
      <OptionSheet
        visible={menu === 'menu'}
        title={`Cambiar ${plural(n)}`}
        value={'' as 'freq'}
        options={[
          { value: 'freq', label: 'Cada cuánto' },
          ...(people.length > 1 ? [{ value: 'who' as const, label: 'A quién le toca' }] : []),
          { value: 'type', label: 'Tipo' },
          ...(rooms.length > 1 ? [{ value: 'room' as const, label: 'Habitación' }] : []),
          { value: 'delete', label: `Eliminar ${plural(n)}` },
        ]}
        onPick={(v) => (v === 'delete' ? remove() : setMenu(v as Menu))}
        onClose={() => setMenu(null)}
      />
      <OptionSheet
        visible={menu === 'freq'}
        title="Cada cuánto"
        value={''}
        options={FREQS.map((d) => ({
          value: String(d),
          label: frequencyLabel(d),
          hint: d === 1 ? undefined : `Cada ${d} días`,
        }))}
        onPick={(v) => finish(bulkFrequency(db, selected, Number(v), new Date()))}
        onClose={() => setMenu(null)}
      />
      <OptionSheet
        visible={menu === 'who'}
        title="A quién le toca"
        value={''}
        options={[
          { value: 'rotating', label: 'Por turnos', hint: 'Reparto automático' },
          { value: 'joint', label: 'En común', hint: 'Cuenta para todas las personas' },
          ...people.map((p) => ({ value: `fixed:${p.id}`, label: `Siempre ${p.name}` })),
        ]}
        onPick={(v) =>
          finish(
            v.startsWith('fixed:')
              ? bulkMode(db, selected, 'fixed', v.slice(6), today, new Date())
              : bulkMode(db, selected, v as 'rotating' | 'joint', null, today, new Date()),
          )
        }
        onClose={() => setMenu(null)}
      />
      <CategorySheet
        visible={menu === 'type'}
        title={`Tipo de ${plural(n)}`}
        chosen={null}
        onPick={(c) => finish(bulkCategory(db, selected, c, new Date()))}
        onClose={() => setMenu(null)}
      />
      <OptionSheet
        visible={menu === 'room'}
        title="Habitación"
        value={''}
        options={rooms.map((r) => ({ value: r.id, label: r.name }))}
        onPick={(v) => finish(bulkRoom(db, selected, v, new Date()))}
        onClose={() => setMenu(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
    paddingHorizontal: spacing.md,
    minHeight: 56,
  },
  count: { flex: 1, textAlign: 'center', fontSize: 15, fontWeight: '700', color: colors.ink },
  action: { minHeight: 48, justifyContent: 'center', paddingHorizontal: spacing.sm },
  cancel: { fontSize: 15, fontWeight: '600', color: colors.textSecondary },
  change: { fontSize: 15, fontWeight: '700', color: colors.primaryDark },
  result: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primaryDark,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
});
