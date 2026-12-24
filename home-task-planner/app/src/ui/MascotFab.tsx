import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState, type Ref } from 'react';
import {
  AccessibilityInfo,
  Animated,
  BackHandler,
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
  urgent: 'flash-outline',
  routine: 'play-outline',
  timer: 'stopwatch-outline',
  ask: 'chatbubble-ellipses-outline',
};

/**
 * Botón flotante de Hoy (0.38): la cara de Hogarín en lugar del +. Desde la 0.59, como en la
 * propuesta aprobada, es una píldora «Añadir» con la cara de Hogarín (`extended`), que se
 * recoge en el círculo al desplazar la lista para tapar menos. Al tocarla, los atajos se
 * despliegan hacia arriba con una animación corta (ninguna con «reducir movimiento»). Se
 * cierra tocando fuera, con atrás o eligiendo. Con la mascota oculta (`expression` null)
 * vuelve el + de siempre, con el mismo menú.
 */
export function MascotFab({
  expression,
  items,
  onPick,
  anchorRef,
  extended = false,
}: {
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
    Animated.timing(progress, { toValue: 1, duration: 180, useNativeDriver: true }).start();
  };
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
            <Animated.View
              key={item.key}
              style={{
                opacity: progress,
                transform: [
                  {
                    translateY: progress.interpolate({
                      inputRange: [0, 1],
                      outputRange: [12 + i * 8, 0],
                    }),
                  },
                ],
              }}
            >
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
          <Ionicons name={open ? 'close' : 'add'} size={30} color={colors.surface} />
        )}
      </Pressable>
    </>
  );
}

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
  fab: {
    position: 'absolute',
    right: spacing.xl,
    bottom: spacing.xl,
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  fabPlain: { backgroundColor: colors.primary },
  fabExtended: {
    width: undefined,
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
