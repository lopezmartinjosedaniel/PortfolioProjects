import { useMemo, useState } from 'react';
import { AccessibilityInfo, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useTaskOrderRaw } from '@/db/hooks';
import { addOwnOrder, removeOwnOrder, setRuleOrder } from '@/db/taskOrder';
import { orderPairs, parseTaskOrder, type OrderTask } from '@/domain/logicalOrder';

import { BottomSheet } from './BottomSheet';
import { alertSheet } from './confirm';
import { ListGroup, ListRow } from './ListGroup';
import { colors, fitLines, spacing } from './theme';

type Item = OrderTask & { roomName: string };

/**
 * «Orden» en la ficha de una tarea (0.105, lienzo de UX 49.1, DL2 A y DL4 A): los órdenes
 * lógicos que le tocan (incluidos, con su porqué, y se pueden quitar) y los propios del hogar,
 * con «Hacer antes que…» y «Hacer después de…». Nada de esto bloquea la tarea.
 */
export function TaskOrderSection({ taskId, tasks }: { taskId: string; tasks: Item[] }) {
  const raw = useTaskOrderRaw();
  const [picking, setPicking] = useState<'before' | 'after' | null>(null);
  const pairs = useMemo(
    () =>
      orderPairs(tasks, parseTaskOrder(raw)).filter(
        (p) => p.before === taskId || p.after === taskId,
      ),
    [tasks, raw, taskId],
  );
  const titleOf = (id: string) => tasks.find((t) => t.id === id)?.title ?? '';
  const reasons = [...new Set(pairs.filter((p) => p.ruleId && !p.off).map((p) => p.reason))];
  const taken = new Set(pairs.filter((p) => !p.off).flatMap((p) => [p.before, p.after]));
  const choices = tasks.filter((t) => t.id !== taskId && !taken.has(t.id));

  const pick = (other: string) => {
    const now = new Date();
    if (picking === 'before') addOwnOrder(db, taskId, other, now);
    else addOwnOrder(db, other, taskId, now);
    AccessibilityInfo.announceForAccessibility(
      picking === 'before' ? `Antes que «${titleOf(other)}»` : `Después de «${titleOf(other)}»`,
    );
    setPicking(null);
  };

  return (
    <View style={{ gap: spacing.xs }}>
      <ListGroup title="Orden">
        {pairs.map((p) => {
          const mineFirst = p.before === taskId;
          const label = mineFirst
            ? `Antes que «${titleOf(p.after)}»`
            : `Después de «${titleOf(p.before)}»`;
          const value = p.ruleId ? (p.off ? 'Quitado' : 'Lógico') : 'Propio';
          return (
            <ListRow
              key={`${p.before}>${p.after}`}
              label={label}
              value={value}
              onPress={() => {
                if (p.ruleId) {
                  setRuleOrder(db, p.before, p.after, p.off, new Date());
                  AccessibilityInfo.announceForAccessibility(
                    p.off ? `${label}: activado` : `${label}: quitado`,
                  );
                  return;
                }
                alertSheet('¿Quitar este orden?', label, [
                  { text: 'Cancelar', style: 'cancel' },
                  {
                    text: 'Quitar',
                    style: 'destructive',
                    onPress: () => removeOwnOrder(db, p.before, p.after, new Date()),
                  },
                ]);
              }}
            />
          );
        })}
        <ListRow
          label="Hacer antes que…"
          accent
          icon="arrow-up"
          onPress={() => setPicking('before')}
        />
        <ListRow
          label="Hacer después de…"
          accent
          icon="arrow-down"
          onPress={() => setPicking('after')}
        />
      </ListGroup>
      <Text style={styles.small}>
        {reasons.length > 0 ? `${reasons.join(' ')} ` : ''}
        No impide hacerla antes: ordena Hoy y avisa. Toca un orden lógico para quitarlo o volver a
        ponerlo. Vale para todo el hogar.
      </Text>

      <BottomSheet visible={picking !== null} onClose={() => setPicking(null)}>
        <Text style={styles.sheetTitle} accessibilityRole="header">
          {picking === 'before' ? 'Hacer antes que…' : 'Hacer después de…'}
        </Text>
        {choices.length === 0 ? (
          <Text style={styles.small}>No hay otras tareas para ordenar con esta.</Text>
        ) : (
          <ScrollView style={{ maxHeight: 420 }}>
            {choices.map((t) => (
              <Pressable
                key={t.id}
                accessibilityRole="button"
                accessibilityLabel={`${t.title}, ${t.roomName}`}
                onPress={() => pick(t.id)}
                style={({ pressed }) => [styles.choice, pressed && { opacity: 0.7 }]}
              >
                <Text style={styles.choiceTitle} numberOfLines={fitLines(1)}>
                  {t.title}
                </Text>
                <Text style={styles.small} numberOfLines={fitLines(1)}>
                  {t.roomName}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  sheetTitle: { fontSize: 18, fontWeight: '800', color: colors.ink, marginBottom: spacing.sm },
  small: { fontSize: 13, color: colors.textSecondary, lineHeight: 18 },
  choice: {
    minHeight: 48,
    justifyContent: 'center',
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  choiceTitle: { fontSize: 15, color: colors.ink, fontWeight: '600' },
});
