import { useEffect, useState, type ReactNode } from 'react';
import {
  Animated,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { isSheetDrag, sheetDismiss, sheetOffset } from '@/domain/swipe';

import { colors, spacing } from './theme';

/**
 * Hoja inferior común (0.36.2): sube desde abajo, se cierra tocando fuera, con atrás o
 * deslizándola hacia abajo (desde el asa o desde cualquier parte que no sea una lista).
 */
export function BottomSheet({
  visible,
  onClose,
  style,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const [drag] = useState(() => new Animated.Value(0));
  // Lo último que el gesto necesita leer, sin recrearlo en cada render.
  const [height, setHeight] = useState(0);
  const [latest] = useState(() => ({ height: 0, onClose }));
  useEffect(() => {
    Object.assign(latest, { height, onClose });
  });
  useEffect(() => {
    if (visible) drag.setValue(0);
  }, [visible, drag]);
  const [pan] = useState(() => {
    const back = () =>
      Animated.spring(drag, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => isSheetDrag(g.dx, g.dy),
      onPanResponderMove: (_, g) => drag.setValue(sheetOffset(g.dy)),
      onPanResponderRelease: (_, g) => {
        if (sheetDismiss(g.dy, g.vy, latest.height)) {
          Animated.timing(drag, {
            toValue: Math.max(latest.height, 300),
            duration: 160,
            useNativeDriver: true,
          }).start(() => latest.onClose());
        } else back();
      },
      onPanResponderTerminate: back,
    });
  });

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Cerrar"
      />
      <Animated.View
        {...pan.panHandlers}
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
        accessibilityViewIsModal
        style={[styles.sheet, style, { transform: [{ translateY: drag }] }]}
      >
        <View style={styles.handleArea} accessibilityElementsHidden importantForAccessibility="no">
          <View style={styles.handle} />
        </View>
        {children}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(28, 35, 33, 0.45)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  handleArea: { alignItems: 'center', paddingVertical: spacing.xs, marginBottom: -spacing.xs },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border },
});
