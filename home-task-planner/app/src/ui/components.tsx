import { showIconLabel } from './iconLabel';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useContext, useState, type ComponentProps, type ReactNode } from 'react';
import {
  type LayoutChangeEvent,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ViewStyle,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { urgencyLevel } from '@/domain/urgency';

import { AliveMascot } from './AliveMascot';
import { spring, timing, useReduceMotion } from './motion';
import { Grow } from './reveal';
import { type Expression } from './Mascot';

import { colors, radius, spacing } from './theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  style?: ViewStyle;
};

/** Lo que se hunde un botón principal al pulsarlo (su canto de abajo). */
export const PUSH_EDGE = 4;

/**
 * El pulsar de un botón (0.76, lienzo 14.3): baja rápido al apoyar el dedo y vuelve con rebote al
 * soltarlo. Con «Quitar animaciones», sin movimiento.
 */
export function usePress() {
  const [v] = useState(() => new Animated.Value(0));
  return {
    value: v,
    onPressIn: () => timing(v, { toValue: 1, duration: 70, useNativeDriver: true }).start(),
    onPressOut: () =>
      spring(v, { toValue: 0, useNativeDriver: true, speed: 16, bounciness: 14 }).start(),
  };
}

/** Lo que encoge al pulsar lo que se aplasta (botones secundarios, chips e iconos). */
export function squashOf(press: Animated.Value, to = 0.95) {
  return press.interpolate({ inputRange: [0, 1], outputRange: [1, to] });
}

/**
 * Botón. Desde la 0.76 (AN18, lienzo 14.3): el principal tiene canto y se hunde al pulsarlo, como
 * una tecla; el resto se aplasta un poco y rebota. Desactivado, quieto.
 */
/** Lo del `style` de un botón que va en su cara (lo demás, como `flex`, en su caja). */
const FACE_KEYS = [
  'borderWidth',
  'borderColor',
  'backgroundColor',
  'minHeight',
  'paddingHorizontal',
  'paddingVertical',
  'borderRadius',
] as const;

export function splitButtonStyle(style: ViewStyle | undefined): {
  box: ViewStyle;
  face: ViewStyle;
} {
  const box: Record<string, unknown> = { ...style };
  const face: Record<string, unknown> = {};
  for (const k of FACE_KEYS)
    if (k in box) {
      face[k] = box[k];
      delete box[k];
    }
  return { box: box as ViewStyle, face: face as ViewStyle };
}

export function Button({ label, onPress, variant = 'primary', disabled, style }: ButtonProps) {
  const press = usePress();
  const { box, face } = splitButtonStyle(style);
  const still = useReduceMotion();
  const push = variant === 'primary' && !disabled;
  const move = disabled
    ? []
    : push
      ? [
          {
            translateY: press.value.interpolate({
              inputRange: [0, 1],
              outputRange: [0, PUSH_EDGE],
            }),
          },
        ]
      : [{ scale: squashOf(press.value) }];
  return (
    <View style={[push && styles.pushWrap, box]}>
      {push && <View style={styles.pushEdge} />}
      <Animated.View style={{ transform: move }}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={onPress}
          onPressIn={press.onPressIn}
          onPressOut={press.onPressOut}
          style={({ pressed }) => [
            styles.button,
            variant === 'primary' && styles.buttonPrimary,
            variant === 'secondary' && styles.buttonSecondary,
            variant === 'danger' && styles.buttonDanger,
            pressed && !disabled && still && { opacity: 0.8 },
            // Desactivado (0.67): fondo neutro y texto legible, no transparente.
            disabled && styles.buttonDisabled,
            face,
          ]}
        >
          <Text
            style={[
              styles.buttonLabel,
              variant === 'primary' && { color: colors.surface },
              variant === 'danger' && { color: colors.dangerText },
              disabled && { color: colors.disabledText },
            ]}
          >
            {label}
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  color = colors.ink,
  background = colors.track,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  color?: string;
  background?: string;
}) {
  const press = usePress();
  return (
    <Animated.View style={{ transform: [{ scale: squashOf(press.value, 0.88) }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        onLongPress={() => showIconLabel(label)}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        hitSlop={4}
        style={[styles.iconButton, { backgroundColor: background }]}
      >
        <Ionicons name={icon} size={20} color={color} />
      </Pressable>
    </Animated.View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  icon,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** Icono de línea delante del texto (0.108, RV4 A). */
  icon?: string;
}) {
  const press = usePress();
  return (
    <Animated.View style={{ transform: [{ scale: squashOf(press.value) }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected }}
        onPress={onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        // 40 dp visibles y 48 al tocar (0.67).
        hitSlop={{ top: 4, bottom: 4 }}
        style={[styles.chip, selected ? styles.chipOn : styles.chipOff]}
      >
        {icon ? (
          <View style={styles.chipRow}>
            <Ionicons
              name={icon as keyof typeof Ionicons.glyphMap}
              size={16}
              color={selected ? colors.surface : colors.textSecondary}
            />
            <Text style={[styles.chipLabel, { color: selected ? colors.surface : colors.ink }]}>
              {label}
            </Text>
          </View>
        ) : (
          <Text style={[styles.chipLabel, { color: selected ? colors.surface : colors.ink }]}>
            {label}
          </Text>
        )}
      </Pressable>
    </Animated.View>
  );
}

/**
 * Pie fijo con los botones de un formulario. Deja sitio a la barra de navegación de Android
 * (la app va de borde a borde) para que el botón no quede debajo de ella.
 */
export function Footer({ children, divider = true }: { children: ReactNode; divider?: boolean }) {
  const bottom = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  return (
    <View
      style={[
        styles.footer,
        divider && styles.footerDivider,
        { paddingBottom: spacing.xl + bottom },
      ]}
    >
      {children}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({
  children,
  color = colors.textSecondary,
  onLayout,
}: {
  children: ReactNode;
  color?: string;
  /** Para saltar a la sección (índice de Ajustes). */
  onLayout?: (e: LayoutChangeEvent) => void;
}) {
  return (
    <Text
      onLayout={onLayout}
      accessibilityRole="header"
      style={[styles.section, { color }]}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.75}
    >
      {children}
    </Text>
  );
}

/** Sección plegable: el título y el recuento se ven siempre; el contenido, si está abierta. */
export function CollapsibleSection({
  title,
  count,
  color = colors.textSecondary,
  detail,
  collapsed,
  onToggle,
  children,
  chip = false,
}: {
  title: string;
  /** null: sin recuento (modo calma, 0.99). */
  count: number | null;
  /** Plegada, va en la fila de chips (`SectionChips`) y aquí no ocupa; abierta, cabecera baja (0.77). */
  chip?: boolean;
  /** Texto tras el recuento (p. ej. «25 min») (0.51). */
  detail?: string;
  color?: string;
  collapsed: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  if (chip && collapsed) return null;
  return (
    <View style={styles.collapsible}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: !collapsed }}
        accessibilityLabel={`${title}${count === null ? '' : `, ${count}`}${detail ? `, ${detail}` : ''}`}
        accessibilityHint={collapsed ? 'Mostrar' : 'Ocultar'}
        onPress={onToggle}
        hitSlop={{ top: 8, bottom: 8 }}
        style={[styles.collapsibleHeader, chip && { minHeight: 30 }]}
      >
        <Text
          style={[styles.section, { color, flex: 1 }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
        >
          {title}
          {count === null ? '' : ` · ${count}`}
          {detail ? ` · ${detail}` : ''}
        </Text>
        <Ionicons name={collapsed ? 'chevron-down' : 'chevron-up'} size={18} color={color} />
      </Pressable>
      {!collapsed && children}
    </View>
  );
}

/**
 * Desplegable (0.35.1): una fila con título, resumen de lo que hay dentro y una flecha que gira.
 * No parece un botón, para no confundirlo con algo que hace una acción.
 */
export function Disclosure({
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  title: string;
  /** Qué hay dentro («Aviso, tiempo, pedir y compartir»); se ve cerrado y abierto. */
  summary?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <View>
      <DisclosureHeader title={title} summary={summary} open={open} onToggle={onToggle} />
      {open && <View style={styles.disclosureBody}>{children}</View>}
    </View>
  );
}

/** Cabecera de un desplegable, para cuando el contenido va en varios bloques. */
export function DisclosureHeader({
  title,
  summary,
  open,
  onToggle,
}: {
  title: string;
  summary?: string;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLabel={summary ? `${title}: ${summary}` : title}
      accessibilityHint={open ? 'Ocultar' : 'Mostrar'}
      onPress={onToggle}
      style={({ pressed }) => [styles.disclosureHeader, pressed && { opacity: 0.7 }]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text
          style={styles.disclosureTitle}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
        >
          {title}
        </Text>
        {summary ? <Text style={styles.disclosureSummary}>{summary}</Text> : null}
      </View>
      <Ionicons
        name={open ? 'chevron-up' : 'chevron-down'}
        size={22}
        color={colors.textSecondary}
      />
    </Pressable>
  );
}

export function FieldLabel({ children }: { children: ReactNode }) {
  return <Text style={styles.fieldLabel}>{children}</Text>;
}

/**
 * Longitud máxima de un campo de texto (0.62): nombres y títulos caben de sobra y el servidor,
 * que rechaza textos de más de 4000 caracteres, nunca ve uno de la app.
 */
export const MAX_FIELD_LENGTH = 120;

export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  maxLength = MAX_FIELD_LENGTH,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'number-pad';
  maxLength?: number;
}) {
  return (
    <View style={{ gap: spacing.sm }}>
      <FieldLabel>{label}</FieldLabel>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        keyboardType={keyboardType}
        maxLength={maxLength}
        style={styles.input}
      />
    </View>
  );
}

export const URGENCY_COLORS = {
  low: colors.urgencyLow,
  mid: colors.urgencyMid,
  high: colors.urgencyHigh,
  overdue: colors.urgencyOverdue,
} as const;

/** Color de la barra de urgencia; `overdue` (vencida) la pone roja aunque no pase del 100 %. */
export const urgencyColor = (u: number, overdue = false) =>
  URGENCY_COLORS[urgencyLevel(u, overdue)];

export function ProgressBar({
  value,
  color = colors.primary,
  height = 8,
  width,
  grow = false,
  index = 0,
}: {
  value: number;
  color?: string;
  height?: number;
  width?: number;
  /** Se llena con un rebote al aparecer (0.76: logros, la primera vez). */
  grow?: boolean;
  index?: number;
}) {
  const pct = `${Math.round(Math.min(Math.max(value, 0), 1) * 100)}%` as const;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{
        min: 0,
        max: 100,
        now: Math.round(Math.min(Math.max(value, 0), 1) * 100),
      }}
      style={{
        height,
        width,
        backgroundColor: colors.track,
        borderRadius: height / 2,
        overflow: 'hidden',
      }}
    >
      <Grow on={grow} index={index} axis="x" style={{ height, width: pct }}>
        <View style={{ height, backgroundColor: color, borderRadius: height / 2 }} />
      </Grow>
    </View>
  );
}

export type EmptyAction = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
};

/**
 * Lista vacía: qué pasa y, si hay algo que hacer, el botón para hacerlo (0.29). Con `mascot`,
 * Hogarín con esa expresión en lugar del icono.
 */
export function EmptyState({
  title,
  body,
  mascot,
  actions = [],
}: {
  title: string;
  body: string;
  mascot?: Expression | null;
  actions?: EmptyAction[];
}) {
  return (
    <Card style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl }}>
      {mascot ? (
        <AliveMascot expression={mascot} size={84} />
      ) : (
        <Ionicons name="checkmark-circle-outline" size={40} color={colors.primary} />
      )}
      <Text style={{ fontSize: 17, fontWeight: '700', color: colors.ink, textAlign: 'center' }}>
        {title}
      </Text>
      <Text style={{ fontSize: 14, color: colors.inkMuted, textAlign: 'center' }}>{body}</Text>
      {actions.length > 0 && (
        <View style={{ alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.sm }}>
          {actions.map((a, i) => (
            <Button
              key={a.label}
              label={a.label}
              variant={a.variant ?? (i === 0 ? 'primary' : 'secondary')}
              onPress={a.onPress}
            />
          ))}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  footer: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
  footerDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  button: {
    minHeight: 52,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPrimary: { backgroundColor: colors.primary },
  pushWrap: { paddingBottom: PUSH_EDGE },
  pushEdge: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: PUSH_EDGE,
    bottom: 0,
    borderRadius: radius.md,
    backgroundColor: colors.primaryDark,
  },
  buttonSecondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  buttonDanger: { backgroundColor: colors.dangerSoft },
  buttonDisabled: {
    backgroundColor: colors.disabledBg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  buttonLabel: { fontSize: 16, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    justifyContent: 'center',
    borderWidth: 1,
  },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipOff: { backgroundColor: colors.surface, borderColor: colors.border },
  disclosureHeader: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  disclosureTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  disclosureSummary: { fontSize: 13, color: colors.textSecondary },
  disclosureBody: { gap: spacing.md, paddingBottom: spacing.sm },
  chipLabel: { fontSize: 14, fontWeight: '600', textAlign: 'center' },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md },
  collapsible: { gap: spacing.sm },
  collapsibleHeader: { flexDirection: 'row', alignItems: 'center', minHeight: 36 },
  section: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: colors.inkMuted },
  input: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    fontSize: 16,
    color: colors.ink,
  },
});
