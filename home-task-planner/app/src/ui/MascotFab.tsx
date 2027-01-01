import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState, type Ref } from 'react';
import {
  AccessibilityInfo,
  Animated,
  BackHandler,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  type HostInstance,
} from 'react-native';

import type { FabAction, FabItem } from '@/domain/fabMenu';
import type { Expression } from '@/domain/mascot';

import { Mascot } from './Mascot';
import { colors, fonts, radius, spacing, heading } from './theme';

const ICONS: Record<FabAction, keyof typeof Ionicons.glyphMap> = {
  new: 'add',
  extra: 'checkmark-done-outline',
  urgent: 'flash-outline',
  routine: 'play-outline',
  timer: 'stopwatch-outline',
  ask: 'chatbubble-ellipses-outline',
  report: 'bug-outline',
};

/**
 * Botón flotante de Hoy (0.38): la cara de Hogarín en lugar del +. Desde la 0.59, como en la
 * propuesta aprobada, es una píldora «Añadir» con la cara de Hogarín (`extended`), que se
 * recoge en el círculo al desplazar la lista para tapar menos. Al tocarla, los atajos se
 * despliegan hacia arriba con una animación corta (ninguna con «reducir movimiento»). Se
 * cierra tocando fuera, con atrás o eligiendo. Con la mascota oculta (`expression` null)
 * vuelve el + de siempre, con el mismo menú. Desde la 0.76 (lienzo 14.3) las opciones salen
 * del botón en abanico, una tras otra y con rebote, y el + gira hasta ser una ×.
 */
export function MascotFab({
  expression,
  items,
  onPick,
  anchorRef,
  extended = false,
  hidden = false,
}: {
  /** Apartado hacia abajo mientras se baja por la lista (0.77, DE6). */
  hidden?: boolean;
  expression: Expression | null;
  /** Píldora con «Añadir» (arriba del todo); si no, solo el círculo. */
  extended?: boolean;
  items: FabItem[];
  onPick: (key: FabAction) => void;
  /** Para que el tutorial pueda resaltar el botón. */
  anchorRef?: Ref<HostInstance>;
}) {
  const [open, setOpen] = useState(false);
  const [progress] = useState(() => new Animated.Value(0));
  const [reduceMotion, setReduceMotion] = useState(false);
  const [away] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const to = hidden && !open ? 1 : 0;
    if (reduceMotion) return away.setValue(to);
    Animated.timing(away, {
      toValue: to,
      duration: 220,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [hidden, open, reduceMotion, away]);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => alive && setReduceMotion(on))
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [open]);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (!next) return progress.setValue(0);
    if (reduceMotion) return progress.setValue(1);
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: FAN_MS,
      easing: Easing.linear,
      useNativeDriver: true,
      // Si algo corta la animación a medias, las opciones no se quedan montadas unas sobre
      // otras (0.80.1): acaban siempre en su sitio.
    }).start(() => progress.setValue(1));
  };
  // Las mismas interpolaciones en cada pintado (0.80.1): crearlas de nuevo mientras Hoy se
  // repinta podía dejar el abanico congelado a medio abrir.
  const fan = useMemo(() => items.map((_, i) => fanStyle(progress, i)), [items, progress]);
  const pick = (key: FabAction) => {
    setOpen(false);
    progress.setValue(0);
    onPick(key);
  };

  return (
    <>
      {open && (
        <Pressable
          style={styles.backdrop}
          onPress={toggle}
          accessibilityRole="button"
          accessibilityLabel="Cerrar el menú de Hogarín"
        />
      )}
      {open && (
        <View style={styles.menu} accessibilityRole="menu">
          {items.map((item, i) => (
            <Animated.View key={item.key} style={fan[i]}>
              <Pressable
                accessibilityRole="menuitem"
                accessibilityLabel={item.hint ? `${item.label}, ${item.hint}` : item.label}
                onPress={() => pick(item.key)}
                style={({ pressed }) => [styles.item, pressed && { opacity: 0.8 }]}
              >
                <View style={styles.pill}>
                  <Text style={styles.label}>{item.label}</Text>
                  {item.hint && <Text style={styles.hint}>{item.hint}</Text>}
                </View>
                <View style={[styles.icon, item.key === 'new' && styles.iconMain]}>
                  <Ionicons
                    name={ICONS[item.key]}
                    size={22}
                    color={item.key === 'new' ? colors.surface : colors.primaryDark}
                  />
                </View>
              </Pressable>
            </Animated.View>
          ))}
        </View>
      )}
      <Animated.View
        pointerEvents={hidden && !open ? 'none' : 'box-none'}
        style={[
          styles.fabSlot,
          {
            transform: [
              { translateY: away.interpolate({ inputRange: [0, 1], outputRange: [0, 120] }) },
            ],
          },
        ]}
      >
        <Pressable
          ref={anchorRef}
          accessibilityRole="button"
          accessibilityLabel={
            extended
              ? 'Añadir y más acciones, menú'
              : expression
                ? 'Hogarín: acciones, menú'
                : 'Acciones, menú'
          }
          accessibilityState={{ expanded: open }}
          onPress={toggle}
          style={({ pressed }) => [
            styles.fab,
            extended ? styles.fabExtended : expression ? styles.fabMascot : styles.fabPlain,
            pressed && { opacity: 0.85 },
          ]}
        >
          {extended ? (
            <>
              {expression ? (
                <View style={styles.face}>
                  <Mascot expression={expression} size={38} framed />
                </View>
              ) : (
                <Ionicons name={open ? 'close' : 'add'} size={26} color={colors.surface} />
              )}
              <Text style={styles.fabLabel}>{open ? 'Cerrar' : 'Añadir'}</Text>
            </>
          ) : expression ? (
            <>
              {/* Ocupa el interior del círculo; el lienzo «framed» la centra y deja margen. */}
              <Mascot expression={expression} size={56} framed />
              {open && (
                <View style={styles.closeBadge}>
                  <Ionicons name="close" size={14} color={colors.surface} />
                </View>
              )}
            </>
          ) : (
            <Animated.View
              style={{
                transform: [
                  {
                    rotate: progress.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0deg', '135deg'],
                    }),
                  },
                ],
              }}
            >
              <Ionicons name="add" size={30} color={colors.surface} />
            </Animated.View>
          )}
        </Pressable>
      </Animated.View>
    </>
  );
}

/**
 * ¿Se aparta Hogarín? (0.77): al bajar más de 8 dp pasada la cabecera, sí; al subir más de 8 dp
 * o volver arriba del todo, vuelve. Entre medias, se queda como estaba.
 */
export function fabAway(prevY: number, y: number, hidden: boolean): boolean {
  if (y < 80) return false;
  if (y - prevY > 8) return true;
  if (prevY - y > 8) return false;
  return hidden;
}

/** Lo que tarda el abanico entero. */
const FAN_MS = 380;
/** Alto de cada opción más su separación: lo que sube cada una desde el botón. */
const ITEM_STEP = 56;

/**
 * Cada opción del abanico (0.76): sale del botón (desde abajo y pequeña) un poco después que la
 * anterior; el rebote lo da la curva del tiempo.
 */
export function fanRange(index: number): [number, number] {
  const start = Math.min(0.4, index * 0.1);
  return [start, start + 0.6];
}

export function fanStyle(progress: Animated.Value, index: number) {
  // Cada opción recorre solo su tramo y se queda en él (0.80.2): antes, al acabar, las primeras
  // seguían creciendo más allá de su tamaño (la de abajo, 1,4 veces) y quedaban desiguales.
  // El rebote va dentro del tramo, así que todas terminan en su sitio y a tamaño 1.
  const range = { inputRange: fanRange(index), extrapolate: 'clamp' as const, easing: BOUNCE };
  return {
    opacity: progress.interpolate({ ...range, outputRange: [0, 1], easing: undefined }),
    transform: [
      { translateY: progress.interpolate({ ...range, outputRange: [(index + 1) * ITEM_STEP, 0] }) },
      { scale: progress.interpolate({ ...range, outputRange: [0.4, 1] }) },
    ],
  } as const;
}

const BOUNCE = Easing.out(Easing.back(1.6));

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(28, 35, 33, 0.35)',
  },
  menu: {
    position: 'absolute',
    right: spacing.xl,
    bottom: spacing.xl + 68,
    // La primera opción («Nueva tarea») abajo, junto al botón.
    flexDirection: 'column-reverse',
    alignItems: 'flex-end',
    gap: spacing.md,
  },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pill: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    elevation: 3,
    alignItems: 'flex-end',
  },
  label: { fontSize: 15, fontWeight: '700', color: colors.ink },
  hint: { fontSize: 12, color: colors.textSecondary },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    marginRight: 8,
  },
  iconMain: { backgroundColor: colors.primary },
  fabSlot: { position: 'absolute', right: spacing.xl, bottom: spacing.xl },
  // El ancho va en cada variante: `width: undefined` no deshace un ancho anterior en la web.
  fab: {
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  fabPlain: { width: 60, backgroundColor: colors.primary },
  fabExtended: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingLeft: 8,
    paddingRight: 20,
    borderRadius: 20,
    backgroundColor: colors.primary,
  },
  face: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabLabel: { fontFamily: fonts.heading, fontSize: heading(17), color: colors.surface },
  fabMascot: {
    width: 60,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  closeBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
