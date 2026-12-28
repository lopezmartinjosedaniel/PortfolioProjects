import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';

import { isHorizontalSwipe, swipeAction, swipeOffset } from '@/domain/swipe';
import { hapticTick } from '@/lib/haptics';

import { spring, timing } from './motion';
import { colors, radius, spacing } from './theme';

type Props = {
  children: ReactNode;
  /** Lo que lee TalkBack del aviso. */
  label: string;
  canArchive: boolean;
  canDelete: boolean;
  onArchive: () => void;
  onSnooze: () => void;
  onDelete: () => void;
  /** Hay selección en marcha: tocar selecciona o quita, y no se desliza. */
  selecting: boolean;
  selected: boolean;
  onSelect: () => void;
};

/**
 * Un aviso de «Peticiones y avisos» que se desliza (0.78, lienzo de UX 16): a la derecha se
 * archiva y a la izquierda se aplaza, como las tareas (NT1). Al pasar el punto de no retorno
 * vibra (NT6). Mantenerlo pulsado lo selecciona (NT2); con la selección en marcha, tocar
 * añade o quita. TalkBack tiene las tres acciones en su menú.
 */
export function SwipeNotice({
  children,
  label,
  canArchive,
  canDelete,
  onArchive,
  onSnooze,
  onDelete,
  selecting,
  selected,
  onSelect,
}: Props) {
  const [shift] = useState(() => new Animated.Value(0));
  const [dir, setDir] = useState<0 | 1 | -1>(0);
  const [width, setWidth] = useState(0);
  const can = { done: canArchive, postpone: true };
  // Lo último que ha pintado el aviso, para el gesto (que se crea una sola vez).
  const [latest] = useState(() => ({ width, can, selecting, onArchive, onSnooze, past: false }));
  Object.assign(latest, { width, can, selecting, onArchive, onSnooze });

  const back = () => spring(shift, { toValue: 0, useNativeDriver: true, bounciness: 6 }).start();
  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => !latest.selecting && isHorizontalSwipe(g.dx, g.dy),
      onPanResponderGrant: () => {
        latest.past = false;
      },
      onPanResponderMove: (_, g) => {
        setDir(g.dx > 0 ? 1 : g.dx < 0 ? -1 : 0);
        shift.setValue(swipeOffset(g.dx, latest.can));
        const past = swipeAction(g.dx, latest.width, latest.can) !== null;
        if (past !== latest.past) {
          latest.past = past;
          if (past) hapticTick(true);
        }
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_, g) => {
        const action = swipeAction(g.dx, latest.width, latest.can);
        if (!action) return back();
        const out = action === 'done' ? latest.width : -latest.width;
        timing(shift, { toValue: out, duration: 160, useNativeDriver: true }).start(() => {
          shift.setValue(0);
          setDir(0);
          if (action === 'done') latest.onArchive();
          else latest.onSnooze();
        });
      },
      onPanResponderTerminate: back,
    }),
  );

  const actions = [
    ...(canArchive ? [{ name: 'archive', label: 'Archivar' }] : []),
    { name: 'snooze', label: 'Aplazar' },
    ...(canDelete ? [{ name: 'delete', label: 'Eliminar' }] : []),
    { name: 'longpress', label: selected ? 'Quitar de la selección' : 'Seleccionar' },
  ];

  return (
    <View style={styles.wrap} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View
        style={[
          styles.under,
          dir > 0 && { backgroundColor: canArchive ? colors.primarySoft : colors.track },
          dir < 0 && { backgroundColor: colors.warningSoft, justifyContent: 'flex-end' },
        ]}
        importantForAccessibility="no-hide-descendants"
      >
        {dir > 0 && (
          <>
            <Ionicons
              name={canArchive ? 'archive-outline' : 'chatbubble-ellipses-outline'}
              size={22}
              color={canArchive ? colors.primaryDark : colors.textSecondary}
            />
            <Text
              style={[
                styles.underText,
                { color: canArchive ? colors.primaryDark : colors.textSecondary },
              ]}
            >
              {canArchive ? 'Archivar' : 'Responde'}
            </Text>
          </>
        )}
        {dir < 0 && (
          <>
            <Text style={[styles.underText, { color: colors.warningText }]}>Aplazar</Text>
            <Ionicons name="alarm-outline" size={22} color={colors.warningText} />
          </>
        )}
      </View>
      <Animated.View style={{ transform: [{ translateX: shift }] }} {...pan.panHandlers}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={selecting ? { selected } : undefined}
          accessibilityHint={
            selecting ? 'Toca para seleccionar o quitar' : 'Mantén pulsado para seleccionar'
          }
          accessibilityActions={actions}
          onAccessibilityAction={(e) => {
            const name = e.nativeEvent.actionName;
            if (name === 'archive') onArchive();
            else if (name === 'snooze') onSnooze();
            else if (name === 'delete') onDelete();
            else if (name === 'longpress') onSelect();
          }}
          onLongPress={onSelect}
          delayLongPress={400}
          onPress={selecting ? onSelect : undefined}
          style={[styles.face, selected && styles.faceOn]}
        >
          <View pointerEvents={selecting ? 'none' : 'auto'}>{children}</View>
          {selected && (
            <View style={styles.tick} importantForAccessibility="no">
              <Ionicons name="checkmark" size={16} color={colors.surface} />
            </View>
          )}
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.lg, overflow: 'hidden' },
  under: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  underText: { fontSize: 14, fontWeight: '700' },
  face: { borderRadius: radius.lg, borderWidth: 2, borderColor: 'transparent' },
  faceOn: { borderColor: colors.primaryDark, backgroundColor: colors.primarySoft },
  tick: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
