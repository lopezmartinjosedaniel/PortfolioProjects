import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Animated, Easing, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { squashScale, Tick } from './check';

import { spring, timing, reduceMotion } from './motion';

import type { TaskView } from '@/db/views';
import { overdueText } from '@/domain/calm';
import { addDays } from '@/domain/dates';
import { DAY_PART_PHRASE } from '@/domain/dayPart';
import type { Density } from '@/domain/density';
import { frequencyLabel } from '@/domain/schedule';
import { formatTime } from '@/domain/time';
import { parseRecurrence, recurrenceLabel } from '@/domain/recurrence';
import { stepsLabel, type StepProgress } from '@/domain/steps';
import { isHorizontalSwipe, swipeAction, swipeOffset } from '@/domain/swipe';

import { IconButton, ProgressBar, urgencyColor } from './components';
import { MemberBadge, type Assignee } from './MemberBadge';
import type { ChainTag } from '@/domain/chainWarning';

import { BottomSheet } from './BottomSheet';
import { isCalm, useCalm } from './calm';
import { noteTouch } from './celebrations';
import { colors, radius, spacing, fitLines } from './theme';

type Props = {
  task: TaskView;
  onToggle: () => void;
  onPostpone?: () => void;
  onTimer?: () => void;
  onOpen?: () => void;
  /** «Eliminar tarea» (0.44): quitarla de hoy con un motivo. */
  onSkip?: () => void;
  /** «Quitar aplazamiento» (0.51): en las aplazadas, vuelve a tocar cuando le correspondía. */
  onUnpostpone?: () => void;
  /** Encadenadas (0.80): «Espera a «X»» o «Bloquea «Y»». */
  chain?: ChainTag | null;
  /** «Enviar al grupo…» (0.79): comparte la tarea con el grupo del hogar. */
  onShare?: () => void;
  /** «La hago yo» (0.83): coger la tarea de otra persona, solo esta vez. */
  onTake?: () => void;
  /** Priorizar o quitar la prioridad (0.101, lienzo 38): solo en Hoy. */
  onPriority?: () => void;
  /** Quién la tiene (solo se muestra si el hogar es compartido). */
  assignee?: Assignee | null;
  /** Línea extra (p. ej. «Se la has pedido a Luis»). */
  note?: string | null;
  /** Tarea de compra: añade un botón que abre la lista (Bring!). */
  onShop?: () => void;
  /** Progreso de sus pasos (HU4.6), si tiene. */
  steps?: StepProgress;
  /** Se está marcando como hecha: enseña el ✓ con una animación antes de moverse. */
  completing?: boolean;
  /** Tamaño de la fila (0.77): cómoda (la de siempre), compacta (dos líneas) o mínima (una). */
  density?: Density;
  /** «Gracias» (0.92, QB4): en lo que hizo otra persona; `on` si ya se las diste. */
  thanks?: { on: boolean; name: string; onPress: () => void } | null;
};

/** Tamaño del círculo de marcar según la densidad; la zona táctil sigue siendo de 48 dp. */
export const CHECK_SIZE: Record<Density, number> = { comoda: 36, compacta: 30, minima: 26 };

/**
 * La línea de datos de una fila compacta (0.77): la misma que la cómoda, sin «~» y con
 * «puntual» en lugar de «una vez, sin fecha», para que quepa en una línea.
 */
export function compactMeta(task: TaskView): string {
  return taskMeta(task).replace('una vez, sin fecha', 'puntual').replace(/~/g, '');
}

/** «2 días después» · «el mismo día». */
export function waitLabel(days: number): string {
  return days === 0 ? 'el mismo día' : days === 1 ? '1 día después' : `${days} días después`;
}

/** «2 días después de «Lavadora de color»». */
export function afterLabel(days: number, title: string): string {
  return days === 0 ? `el mismo día que «${title}»` : `${waitLabel(days)} de «${title}»`;
}

/**
 * Lo que lee TalkBack en la fila (0.42): el nombre, si está planificada, la línea de detalles, los
 * pasos y la nota; antes solo decía «Ver …». «~» se lee «unos» y «·» hace de pausa.
 */
export function rowA11yLabel(
  task: TaskView,
  note?: string | null,
  steps?: StepProgress,
  chain?: ChainTag | null,
): string {
  const done = !!task.doneTodayId;
  const parts = [
    task.title,
    !done && task.prioritized ? 'priorizada' : null,
    !done && task.pinnedDate === task.due ? 'planificada' : null,
    taskMeta(task).replace(/~/g, 'unos '),
    !done && steps && steps.total > 0
      ? `${steps.done} de ${steps.total} ${steps.total === 1 ? 'paso' : 'pasos'}`
      : null,
    note ?? null,
    !done && chain ? chain.text : null,
  ];
  return parts
    .filter((x): x is string => !!x)
    .join('. ')
    .replace(/ · /g, ', ');
}

export function taskMeta(task: TaskView): string {
  if (task.doneTodayId) return `${task.roomName} · hecha hoy`;
  if (task.status === 'overdue') {
    // Modo calma (0.99, QE2): «Toca desde el jueves».
    const text = overdueText(
      task.overdueDays,
      isCalm(),
      addDays(task.due, task.overdueDays),
      task.due,
    );
    return `${text} · ${task.roomName}`;
  }
  const pinned =
    task.pinnedDate === task.due && task.pinnedMinutes !== null
      ? ` · a las ${formatTime(task.pinnedMinutes)}`
      : '';
  const part = task.dayPart && !pinned ? ` · ${DAY_PART_PHRASE[task.dayPart]}` : '';
  // Toda la casa (0.48): el total y de dónde sale.
  const rooms =
    task.wholeHouse && task.perRoomMinutes > 0
      ? ` (${task.perRoomMinutes} × ${Math.round(task.estMinutes / task.perRoomMinutes)} habitaciones)`
      : '';
  return `${task.roomName} · ${taskHow(task)} · ~${task.estMinutes} min${rooms}${pinned}${part}`;
}

/** Cada cuánto toca: «cada 7 días», «lunes y jueves», «una vez», «1 día después de «X»». */
export function taskHow(
  task: Pick<
    TaskView,
    'afterTitle' | 'afterDays' | 'recurrence' | 'oneOff' | 'pinnedDate' | 'frequencyDays'
  >,
): string {
  const pattern = parseRecurrence(task.recurrence);
  return task.afterTitle
    ? afterLabel(task.afterDays, task.afterTitle)
    : pattern
      ? recurrenceLabel(pattern)
      : task.oneOff
        ? task.pinnedDate
          ? 'una vez'
          : 'una vez, sin fecha'
        : frequencyLabel(task.frequencyDays);
}

export function TaskRow({
  task,
  onToggle,
  onPostpone,
  onTimer,
  onOpen,
  onSkip,
  onUnpostpone,
  onShare,
  onTake,
  onPriority,
  chain,
  assignee,
  note,
  onShop,
  thanks,
  steps,
  completing = false,
  density = 'comoda',
}: Props) {
  const comfy = density === 'comoda';
  const minimal = density === 'minima';
  const checkSize = CHECK_SIZE[density];
  const done = task.doneTodayId !== null;
  const checked = done || completing;
  const [squash] = useState(() => new Animated.Value(1));
  const [draw] = useState(() => new Animated.Value(1));
  const [fade] = useState(() => new Animated.Value(1));
  const [shift] = useState(() => new Animated.Value(0));
  const [leave] = useState(() => new Animated.Value(0));
  const [menu, setMenu] = useState(false);
  const [width, setWidth] = useState(0);
  // Al marcarla (0.75, lienzo 13.3): el círculo se aplasta y rebota como Hogarín, el ✓ se
  // dibuja y, a los 0,4 s, la fila sale hacia la derecha camino de «Hechas hoy».
  useEffect(() => {
    if (!completing) {
      fade.setValue(1);
      leave.setValue(0);
      return;
    }
    squash.setValue(0);
    draw.setValue(reduceMotion() ? 1 : 0);
    const run = Animated.parallel([
      timing(squash, {
        toValue: 1,
        duration: 450,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      timing(draw, { toValue: 1, duration: 300, delay: 120, useNativeDriver: false }),
      Animated.sequence([
        timing(fade, { toValue: 0.55, duration: 300, useNativeDriver: true }),
        Animated.parallel([
          timing(leave, {
            toValue: Math.max(width, 360),
            duration: 260,
            delay: 120,
            easing: Easing.in(Easing.cubic),
            useNativeDriver: true,
          }),
          timing(fade, { toValue: 0, duration: 260, delay: 120, useNativeDriver: true }),
        ]),
      ]),
    ]);
    run.start();
    return () => run.stop();
    // El ancho se lee al empezar; no reinicia la animación.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [completing, squash, draw, fade, leave]);
  const { scaleX, scaleY } = squashScale(squash);

  // Deslizar (0.31): a la derecha, hecha (o deshacer); a la izquierda, aplazar.
  const can = { done: !completing, postpone: !done && !completing && !!onPostpone };
  // Lo último que ha pintado la fila, para el gesto (que se crea una sola vez).
  const [latest] = useState(() => ({ width, can, onToggle, onPostpone }));
  useEffect(() => {
    Object.assign(latest, { width, can, onToggle, onPostpone });
  });
  const [pan] = useState(() => {
    const back = () => spring(shift, { toValue: 0, useNativeDriver: true, bounciness: 6 }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => isHorizontalSwipe(g.dx, g.dy),
      onPanResponderMove: (_, g) => shift.setValue(swipeOffset(g.dx, latest.can)),
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_, g) => {
        const { width: w, can: c, onToggle: toggle, onPostpone: postpone } = latest;
        const action = swipeAction(g.dx, w, c);
        back();
        if (action === 'done') {
          noteTouch(g.moveX, g.moveY);
          toggle();
        } else if (action === 'postpone') postpone?.();
      },
      onPanResponderTerminate: back,
    });
  });

  const overdue = !done && task.status === 'overdue';
  const calm = useCalm();
  const extra =
    !done && (onPriority || onTake || onTimer || onPostpone || onSkip || onUnpostpone || onShare);
  const prioritized = !done && task.prioritized === true;
  const priorityLabel = prioritized ? 'Quitar prioridad' : 'Priorizar';
  const menuItems = [
    // Lo primero del menú en Hoy (lienzo de UX 38, PR3 A).
    onPriority && {
      label: priorityLabel,
      icon: (prioritized ? 'star' : 'star-outline') as 'star',
      run: onPriority,
    },
    // Lo primero en las tareas de otra persona (lienzo de UX 21, LH1).
    onTake && { label: 'La hago yo', icon: 'hand-left-outline' as const, run: onTake },
    onTimer && { label: 'Cronometrar', icon: 'stopwatch-outline' as const, run: onTimer },
    onUnpostpone && {
      label: 'Quitar aplazamiento',
      icon: 'arrow-undo-outline' as const,
      run: onUnpostpone,
    },
    onPostpone && {
      label: onUnpostpone ? 'Cambiar el día' : 'Aplazar',
      icon: 'calendar-outline' as const,
      run: onPostpone,
    },
    onShare && { label: 'Enviar al grupo…', icon: 'paper-plane-outline' as const, run: onShare },
    onOpen && { label: 'Ver la tarea', icon: 'open-outline' as const, run: onOpen },
    onSkip && { label: 'Eliminar tarea', icon: 'trash-outline' as const, run: onSkip },
  ].filter((x) => !!x);
  const a11yActions = [
    { name: 'toggle', label: done ? 'Deshacer' : 'Marcar como hecha' },
    ...(!done && onPriority ? [{ name: 'priority', label: priorityLabel }] : []),
    ...(!done && onTake ? [{ name: 'take', label: 'La hago yo' }] : []),
    ...(!done && onUnpostpone ? [{ name: 'unpostpone', label: 'Quitar aplazamiento' }] : []),
    ...(can.postpone
      ? [{ name: 'postpone', label: onUnpostpone ? 'Cambiar el día' : 'Aplazar' }]
      : []),
    ...(!done && onTimer ? [{ name: 'timer', label: 'Cronometrar' }] : []),
    ...(!done && onShare ? [{ name: 'share', label: 'Enviar al grupo' }] : []),
    ...(!done && onSkip ? [{ name: 'skip', label: 'Eliminar tarea' }] : []),
  ];

  return (
    <View
      style={styles.wrap}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      testID={`fila-${task.id}`}
    >
      <View style={styles.under} importantForAccessibility="no-hide-descendants">
        <View style={[styles.underSide, { backgroundColor: colors.primarySoft }]}>
          <Ionicons
            name={done ? 'arrow-undo' : 'checkmark-circle'}
            size={22}
            color={colors.primaryDark}
          />
          <Text style={[styles.underText, { color: colors.primaryDark }]}>
            {done ? 'Deshacer' : 'Hecha'}
          </Text>
        </View>
        <View
          style={[
            styles.underSide,
            { backgroundColor: colors.warningSoft, justifyContent: 'flex-end' },
          ]}
        >
          {can.postpone && (
            <>
              <Text style={[styles.underText, { color: colors.warningText }]}>Aplazar</Text>
              <Ionicons name="calendar" size={22} color={colors.warningText} />
            </>
          )}
        </View>
      </View>
      <Animated.View
        style={[
          styles.row,
          !comfy && (minimal ? styles.rowMinimal : styles.rowCompact),
          // Priorizada (PR4 A): fondo suave además de la estrella.
          prioritized && { backgroundColor: colors.warningSoft },
          { opacity: fade, transform: [{ translateX: Animated.add(shift, leave) }] },
        ]}
        {...pan.panHandlers}
      >
        {/* La urgencia como franja a la izquierda en compacta y mínima (DE2). */}
        {!comfy && !done && task.urgency > 0 && (
          <View
            style={[
              styles.stripe,
              { backgroundColor: urgencyColor(task.urgency, task.status === 'overdue' && !calm) },
            ]}
          />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={rowA11yLabel(task, note, steps, chain)}
          accessibilityHint="Toca dos veces para abrirla. Más acciones (marcar, aplazar) en el menú de acciones"
          accessibilityActions={a11yActions}
          onAccessibilityAction={(e) => {
            const name = e.nativeEvent.actionName;
            if (name === 'toggle') onToggle();
            else if (name === 'postpone') onPostpone?.();
            else if (name === 'timer') onTimer?.();
            else if (name === 'skip') onSkip?.();
            else if (name === 'unpostpone') onUnpostpone?.();
            else if (name === 'share') onShare?.();
            else if (name === 'take') onTake?.();
            else if (name === 'priority') onPriority?.();
          }}
          onPress={onOpen}
          // Sin «…» en compacta y mínima (0.77): el menú, con una pulsación larga.
          onLongPress={extra ? () => setMenu(true) : undefined}
          style={[styles.body, !comfy && styles.bodyTight]}
        >
          <View style={styles.titleLine}>
            <Text
              style={[styles.title, done && styles.titleDone, { flex: 1 }]}
              numberOfLines={fitLines(comfy ? 2 : 1)}
            >
              {/* Priorizada (0.101, PR4 A): estrella ámbar, forma además de color. */}
              {prioritized && (
                <Ionicons
                  name="star"
                  size={14}
                  color={colors.warningText}
                  accessibilityLabel="Priorizada"
                />
              )}
              {prioritized ? ' ' : ''}
              {!done && task.pinnedDate === task.due && (
                <Ionicons
                  name="pin"
                  size={14}
                  color={colors.primaryDark}
                  accessibilityLabel="Planificada"
                />
              )}
              {!done && task.pinnedDate === task.due ? ' ' : ''}
              {/* Forma además de color (0.67, WCAG 1.4.1): la vencida lleva «!». */}
              {overdue && (
                <Ionicons
                  name="alert-circle"
                  size={15}
                  color={calm ? colors.urgencyHigh : colors.urgencyOverdue}
                  accessibilityLabel={calm ? 'De otro día' : 'Vencida'}
                />
              )}
              {overdue ? ' ' : ''}
              {task.title}
            </Text>
            {/* Mínima (0.105): la cadena, solo con un icono; el texto lo lee TalkBack. */}
            {minimal && !done && chain && chain.kind !== 'order' && chain.kind !== 'after' && (
              <Ionicons
                name="link"
                size={13}
                color={chain.kind === 'block' ? colors.warningText : colors.primaryDark}
                importantForAccessibility="no"
              />
            )}
            {minimal && !done && (
              <Text style={styles.meta} numberOfLines={1}>
                {task.estMinutes} min
              </Text>
            )}
          </View>
          {comfy && (
            <Text style={[styles.meta, overdue && { color: colors.danger }]}>
              {taskMeta(task)}
              {!done && steps && steps.total > 0 ? ` · ${stepsLabel(steps)}` : ''}
            </Text>
          )}
          {density === 'compacta' && (
            <View style={styles.metaLine}>
              {assignee && <MemberBadge who={assignee} size={18} />}
              <Text
                style={[styles.meta, { flex: 1 }, overdue && { color: colors.danger }]}
                numberOfLines={1}
              >
                {/* Compacta (0.105): la cadena o el orden, al principio de los datos, sin otra línea. */}
                {!done && chain && (
                  <Text
                    style={[
                      styles.chainText,
                      { color: chain.kind === 'block' ? colors.warningText : colors.primaryDark },
                    ]}
                  >
                    {chain.text} ·{' '}
                  </Text>
                )}
                {note && <Text style={styles.note}>{note} · </Text>}
                {compactMeta(task)}
                {!done && steps && steps.total > 0 ? ` · ${stepsLabel(steps)}` : ''}
              </Text>
            </View>
          )}
          {comfy && note && <Text style={styles.note}>{note}</Text>}
          {comfy && !done && chain && (
            <View
              style={[styles.chain, chain.kind !== 'block' ? styles.chainWait : styles.chainBlock]}
              importantForAccessibility="no-hide-descendants"
            >
              <Ionicons
                name={chain.kind === 'order' ? 'swap-vertical' : 'link'}
                size={13}
                color={chain.kind !== 'block' ? colors.primaryDark : colors.warningText}
              />
              <Text
                style={[
                  styles.chainText,
                  { color: chain.kind !== 'block' ? colors.primaryDark : colors.warningText },
                ]}
                numberOfLines={1}
              >
                {chain.text}
              </Text>
            </View>
          )}
          {comfy && !done && (
            <ProgressBar
              value={task.urgency}
              color={urgencyColor(task.urgency, task.status === 'overdue' && !calm)}
              height={4}
            />
          )}
        </Pressable>
        {assignee && density !== 'compacta' && (
          <MemberBadge who={assignee} size={minimal ? 20 : undefined} />
        )}
        {!done && (onShop || extra) && (
          <View style={styles.actions}>
            {onShop && (
              <IconButton
                icon="cart-outline"
                label="Abrir la lista de la compra"
                onPress={onShop}
              />
            )}
            {extra && (
              <IconButton
                icon="ellipsis-horizontal"
                label={`Más opciones de ${task.title}`}
                onPress={() => setMenu(true)}
              />
            )}
          </View>
        )}
        {done && thanks && (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: thanks.on }}
            accessibilityLabel={
              thanks.on
                ? `Quitar las gracias a ${thanks.name}`
                : `Dar las gracias a ${thanks.name} por ${task.title}`
            }
            onPress={thanks.onPress}
            hitSlop={4}
            style={({ pressed }) => [
              styles.thanks,
              thanks.on && styles.thanksOn,
              pressed && { opacity: 0.7 },
            ]}
          >
            <Text style={[styles.thanksText, thanks.on && styles.thanksTextOn]}>
              {thanks.on ? '💚 Gracias' : 'Gracias'}
            </Text>
          </Pressable>
        )}
        {/* Marcar, a la derecha y redondo, al alcance del pulgar (0.57). */}
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked }}
          accessibilityLabel={done ? `Deshacer: ${task.title}` : `Marcar como hecha: ${task.title}`}
          onPress={(e) => {
            noteTouch(e.nativeEvent.pageX, e.nativeEvent.pageY);
            onToggle();
          }}
          disabled={completing}
          hitSlop={8 + (CHECK_SIZE.comoda - checkSize) / 2}
        >
          <Animated.View
            style={[
              styles.check,
              { width: checkSize, height: checkSize, borderRadius: checkSize / 2 },
              checked ? styles.checkOn : styles.checkOff,
              { transform: [{ scaleX }, { scaleY }] },
            ]}
          >
            {checked && <Tick progress={draw} size={Math.round(checkSize * 0.6)} />}
          </Animated.View>
        </Pressable>
      </Animated.View>
      {menu && (
        <BottomSheet visible onClose={() => setMenu(false)} style={styles.sheet}>
          <Text style={styles.kicker} numberOfLines={fitLines(1)}>
            {task.title}
          </Text>
          {menuItems.map((m) => (
            <Pressable
              key={m.label}
              accessibilityRole="button"
              accessibilityLabel={m.label}
              onPress={() => {
                setMenu(false);
                m.run();
              }}
              style={({ pressed }) => [styles.option, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name={m.icon} size={22} color={colors.ink} />
              <Text style={styles.optionText}>{m.label}</Text>
            </Pressable>
          ))}
          <Text style={styles.hint}>
            Truco: desliza la fila a la derecha para marcarla y a la izquierda para aplazarla.
          </Text>
        </BottomSheet>
      )}
    </View>
  );
}

/** El ✓ blanco del círculo, que se dibuja de un trazo al marcar (0.75). */
const styles = StyleSheet.create({
  thanks: {
    minHeight: 40,
    minWidth: 48,
    paddingHorizontal: spacing.md,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thanksOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  thanksText: { fontSize: 13, fontWeight: '800', color: colors.ink },
  thanksTextOn: { color: colors.primaryDark },
  actions: { flexDirection: 'row', gap: spacing.sm },
  wrap: { borderRadius: radius.xl, overflow: 'hidden' },
  under: { ...StyleSheet.absoluteFill, flexDirection: 'row' },
  underSide: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  underText: { fontSize: 14, fontWeight: '700' },
  sheet: { gap: spacing.xs },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  option: {
    minHeight: 52,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  optionText: { fontSize: 16, fontWeight: '600', color: colors.ink },
  hint: { fontSize: 13, color: colors.textSecondary, marginTop: spacing.sm },
  row: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.md,
    paddingRight: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  check: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
  },
  // Hecha: con contorno, como Hogarín (0.75).
  checkOn: { backgroundColor: colors.primary, borderColor: colors.primaryDark, borderWidth: 3 },
  checkOff: { backgroundColor: colors.surface, borderColor: colors.primary },
  body: { flex: 1, gap: 4, minHeight: 44, justifyContent: 'center' },
  bodyTight: { gap: 2, minHeight: 0 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowCompact: { minHeight: 56, paddingVertical: 6, gap: spacing.sm },
  rowMinimal: { minHeight: 44, paddingVertical: 4, gap: spacing.sm },
  stripe: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5 },
  title: { fontSize: 15, fontWeight: '600', color: colors.ink },
  titleDone: { color: colors.textSecondary, textDecorationLine: 'line-through' },
  meta: { fontSize: 12, color: colors.textSecondary },
  note: { fontSize: 12, fontWeight: '600', color: colors.primaryDark },
  chain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 1,
    marginTop: 2,
  },
  chainWait: { backgroundColor: colors.primarySoft },
  chainBlock: { backgroundColor: colors.warningSoft },
  chainText: { fontSize: 12, fontWeight: '600', flexShrink: 1 },
});
