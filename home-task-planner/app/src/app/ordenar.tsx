import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { db } from '@/db/client';
import { useLocalSetting, useTaskViews } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import { todayLists, type TaskView } from '@/db/views';
import {
  applyOrder,
  dropIndex,
  mergeOrder,
  moveItem,
  orderValue,
  parseOrder,
  TODAY_ORDER_KEY,
} from '@/domain/manualOrder';
import { hapticTick } from '@/lib/haptics';
import { useToday } from '@/lib/useToday';
import { Button } from '@/ui/components';
import { colors, radius, spacing } from '@/ui/theme';

/** Alto de cada fila (con su separación): el arrastre cuenta filas con él. */
const ROW = 64;

/**
 * «Mi orden» (0.92, QB1): las pendientes de hoy, para ponerlas en el orden de cada persona
 * (p. ej. el recorrido por la casa). Se arrastra por el asa; con TalkBack, «Mover arriba» y
 * «Mover abajo». Se guarda en este móvil.
 */
export default function Ordenar() {
  const today = useToday();
  const { views } = useTaskViews(today);
  const saved = parseOrder(useLocalSetting(TODAY_ORDER_KEY));
  const pending = useMemo(() => {
    const l = todayLists(views);
    return [...l.overdue, ...l.today];
  }, [views]);
  const [ids, setIds] = useState<string[] | null>(null);
  const byId = new Map(pending.map((t) => [t.id, t]));
  const list: TaskView[] = (ids ?? applyOrder(pending, saved).map((t) => t.id))
    .map((id) => byId.get(id))
    .filter((t): t is TaskView => !!t);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const [dy] = useState(() => new Animated.Value(0));

  const commit = (next: string[]) => {
    setIds(next);
    setLocal(db, TODAY_ORDER_KEY, orderValue(mergeOrder(saved, next)));
  };
  const move = (from: number, to: number, announce = false) => {
    const current = list.map((t) => t.id);
    if (to < 0 || to >= current.length || from === to) return;
    commit(moveItem(current, from, to));
    if (announce) {
      AccessibilityInfo.announceForAccessibility(
        `${list[from].title}: posición ${to + 1} de ${current.length}`,
      );
    }
  };

  const responder = (index: number) =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        dy.setValue(0);
        hapticTick(true);
        setDrag({ from: index, to: index });
      },
      onPanResponderMove: (_, g) => {
        dy.setValue(g.dy);
        const to = dropIndex(index, g.dy, ROW, list.length);
        setDrag((d) => (d && d.to !== to ? { ...d, to } : d));
      },
      onPanResponderRelease: (_, g) => {
        const to = dropIndex(index, g.dy, ROW, list.length);
        setDrag(null);
        dy.setValue(0);
        move(index, to);
      },
      onPanResponderTerminate: () => {
        setDrag(null);
        dy.setValue(0);
      },
    });

  // Mientras se arrastra, las demás se apartan para dejar el hueco.
  const shown = drag ? moveItem(list, drag.from, drag.to) : list;

  return (
    <ScrollView contentContainerStyle={styles.content} scrollEnabled={!drag}>
      <Text style={styles.help}>
        Arrastra por el asa (≡) para ponerlas en tu orden, por ejemplo el recorrido por la casa. Lo
        nuevo sale al final. Solo cambia en este móvil.
      </Text>
      {list.length === 0 ? (
        <Text style={styles.help}>Hoy no hay nada pendiente que ordenar.</Text>
      ) : (
        <View>
          {shown.map((t) => {
            const index = list.findIndex((x) => x.id === t.id);
            const dragging = drag?.from === index;
            const pos = shown.indexOf(t);
            return (
              <Animated.View
                key={t.id}
                accessible
                accessibilityLabel={`${t.title}, posición ${pos + 1} de ${list.length}`}
                accessibilityActions={[
                  { name: 'up', label: 'Mover arriba' },
                  { name: 'down', label: 'Mover abajo' },
                ]}
                onAccessibilityAction={(e) =>
                  move(index, index + (e.nativeEvent.actionName === 'up' ? -1 : 1), true)
                }
                style={[
                  styles.row,
                  dragging && {
                    zIndex: 2,
                    elevation: 6,
                    transform: [
                      { translateY: Animated.subtract(dy, (drag!.to - drag!.from) * ROW) },
                    ],
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.title} numberOfLines={1}>
                    {t.title}
                  </Text>
                  <Text style={styles.sub} numberOfLines={1}>
                    {t.wholeHouse ? 'Toda la casa' : t.roomName} · {t.estMinutes} min
                  </Text>
                </View>
                <View
                  {...responder(index).panHandlers}
                  style={styles.handle}
                  importantForAccessibility="no-hide-descendants"
                >
                  <Ionicons name="reorder-three" size={26} color={colors.textSecondary} />
                </View>
              </Animated.View>
            );
          })}
        </View>
      )}
      <Button label="Listo" onPress={() => router.back()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  help: { fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  row: {
    height: ROW - spacing.sm,
    marginBottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
  },
  title: { fontSize: 15, fontWeight: '600', color: colors.ink },
  sub: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  handle: { width: 52, height: '100%', alignItems: 'center', justifyContent: 'center' },
});
