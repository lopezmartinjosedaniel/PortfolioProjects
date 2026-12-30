import { useContext, useEffect, useState, type ReactNode } from 'react';
import {
  Animated,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { spring, timing, useReduceMotion } from './motion';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import {
  SHEET_HANDLE_ZONE,
  SHEET_TOP_ZONE,
  inSheetZone,
  isSheetDrag,
  sheetDismiss,
  sheetOffset,
} from '@/domain/swipe';

import { useKeyboardHeight } from '@/lib/useKeyboardHeight';

import { colors, spacing } from './theme';

/**
 * Hoja inferior común (0.36.2): sube desde abajo, se cierra tocando fuera, con atrás o
 * deslizándola hacia abajo. Desde arriba (asa y título) el arrastre gana siempre, aunque
 * empiece sobre un botón o un chip (0.65.1); en el resto, si no es una lista.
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
  const insets = useContext(SafeAreaInsetsContext);
  const bottomInset = insets?.bottom ?? 0;
  // Con el teclado abierto, la hoja sube por encima de él (0.104.3): la app va de borde a borde
  // y la ventana no se encoge. Nunca pasa de la barra de estado.
  const keyboard = useKeyboardHeight();
  const windowHeight = useWindowDimensions().height;
  const still = useReduceMotion();
  const [drag] = useState(() => new Animated.Value(0));
  // Lo último que el gesto necesita leer, sin recrearlo en cada render.
  const [latest] = useState(() => ({ height: 0, top: null as number | null, onClose }));
  const [height, setHeight] = useState(0);
  const [top, setTop] = useState<number | null>(null);
  useEffect(() => {
    Object.assign(latest, { height, top, onClose });
  });
  // Entra desde abajo con un pequeño rebote (0.75, lienzo 13.3); el fondo aparece fundido.
  useEffect(() => {
    if (!visible) return;
    if (still) {
      drag.setValue(0);
      return;
    }
    drag.setValue(ENTER_FROM);
    spring(drag, { toValue: 0, useNativeDriver: true, speed: 14, bounciness: 7 }).start();
  }, [visible, drag, still]);
  const [pan] = useState(() => {
    const back = () => spring(drag, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
    const fromTop = (y: number, zone: number) => inSheetZone(y, latest.top, zone);
    return PanResponder.create({
      // El asa: el gesto es de la hoja desde el primer toque.
      onStartShouldSetPanResponderCapture: (e) => fromTop(e.nativeEvent.pageY, SHEET_HANDLE_ZONE),
      // Asa y título: se lo quita a botones y chips en cuanto se arrastra hacia abajo.
      onMoveShouldSetPanResponderCapture: (_, g) =>
        isSheetDrag(g.dx, g.dy) && fromTop(g.y0, SHEET_TOP_ZONE),
      // Resto de la hoja: solo si nadie de dentro (una lista) se queda el gesto.
      onMoveShouldSetPanResponder: (_, g) => isSheetDrag(g.dx, g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => drag.setValue(sheetOffset(g.dy)),
      onPanResponderRelease: (_, g) => {
        if (sheetDismiss(g.dy, g.vy, latest.height)) {
          timing(drag, {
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
    <Modal
      visible={visible}
      transparent
      animationType={still ? 'none' : 'fade'}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.backdrop}
        // La hoja empieza donde acaba el fondo: así se sabe dónde está su parte de arriba.
        onLayout={(e) => setTop(e.nativeEvent.layout.height)}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Cerrar"
      />
      <Animated.View
        {...pan.panHandlers}
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
        accessibilityViewIsModal
        style={[
          styles.sheet,
          style,
          // Por encima de los botones de Android (la app va de borde a borde) y del teclado.
          {
            paddingBottom: spacing.xl + bottomInset + keyboard,
            maxHeight: windowHeight - (insets?.top ?? 0) - spacing.md,
          },
          { transform: [{ translateY: drag }] },
        ]}
      >
        <View style={styles.handleArea} accessibilityElementsHidden importantForAccessibility="no">
          <View style={styles.handle} />
        </View>
        {children}
      </Animated.View>
    </Modal>
  );
}

/** Desde dónde sube la hoja al abrirse. */
const ENTER_FROM = 420;

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(28, 35, 33, 0.45)' },
  sheet: {
    backgroundColor: colors.raised,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.xl,
    paddingTop: 0,
    gap: spacing.md,
  },
  handleArea: { alignItems: 'center', paddingTop: spacing.md, paddingBottom: spacing.sm },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border },
});
