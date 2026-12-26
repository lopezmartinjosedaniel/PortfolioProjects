import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Text as SvgText } from 'react-native-svg';

import { durationLabel } from '@/domain/weekPlan';

import { celebrate, recentlyDone } from './celebrations';
import { spring, timing } from './motion';

import { colors, fonts, radius, spacing, heading, fitLines } from './theme';

// Compacta (0.58): una sola fila baja, para que las tareas se vean sin desplazar.
const SIZE = 46;
const STROKE = 6;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;

/** Texto de la tarjeta del día (0.57), aparte para probarlo. */
export function dayHeroText({
  done,
  total,
  pendingMinutes,
  pending,
  overdue,
  others = 0,
}: {
  done: number;
  total: number;
  pendingMinutes: number;
  pending: number;
  overdue: number;
  /** Pendientes de las demás personas (hogar compartido): no son tuyas, pero se ven abajo. */
  others?: number;
}): { title: string; detail: string; label: string } {
  // Sin nada tuyo, solo se celebra si de verdad se ha hecho algo (0.65.1: de vacaciones salía
  // «¡Todo hecho!» con 0 de 5).
  const title =
    pending > 0
      ? `Quedan ${durationLabel(pendingMinutes)}`
      : done > 0
        ? '¡Todo hecho!'
        : others > 0
          ? 'Nada tuyo pendiente'
          : 'Hoy no toca nada';
  const parts = [
    others > 0
      ? `${pending} ${pending === 1 ? 'tuya' : 'tuyas'}`
      : `${pending} ${pending === 1 ? 'tarea' : 'tareas'}`,
  ];
  if (overdue > 0) parts.push(`${overdue} ${overdue === 1 ? 'vencida' : 'vencidas'}`);
  if (others > 0) parts.push(`${others} del resto`);
  return {
    title,
    detail:
      pending === 0
        ? `${done} de ${total} hechas` + (others > 0 ? ` · ${others} del resto` : '')
        : parts.join(' · '),
    label: `${done} de ${total} hechas. ${title}`,
  };
}

/** ¿La racha acaba de subir? (no al abrir la pantalla, que no hay valor anterior). */
export function streakRose(prev: number | null, next: number): boolean {
  return prev !== null && next > prev && next > 1;
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Un saltito (escala 1 → 1,35 → 1) cada vez que cambia `key`. */
function useBump(key: number, grow = 0.35) {
  const [v] = useState(() => new Animated.Value(0));
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    v.setValue(0);
    timing(v, {
      toValue: 1,
      duration: 500,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [key, v]);
  return v.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 1 + grow, 1] });
}

/**
 * Tarjeta del día en Hoy (0.57): anillo con lo hecho, lo que queda y la racha. Sustituye a la
 * barra de progreso; los colores son los de la marca (bosque, hoja y girasol).
 */
export function DayHero({
  done,
  total,
  pendingMinutes,
  pending,
  overdue,
  others = 0,
  streak,
}: {
  done: number;
  total: number;
  pendingMinutes: number;
  pending: number;
  overdue: number;
  others?: number;
  streak: number;
}) {
  const progress = total > 0 ? Math.min(1, done / total) : 0;
  const text = dayHeroText({ done, total, pendingMinutes, pending, overdue, others });
  // 0.75 (lienzo 13.3): el anillo avanza con un pequeño rebote, la cifra da un saltito y, si la
  // racha sube por lo que acabas de marcar, la llama salta y suelta chispas.
  const [ring] = useState(() => new Animated.Value(progress));
  useEffect(() => {
    spring(ring, { toValue: progress, useNativeDriver: false, speed: 10, bounciness: 8 }).start();
  }, [progress, ring]);
  const offset = ring.interpolate({ inputRange: [0, 1], outputRange: [C, 0] });
  const ringOpacity = ring.interpolate({
    inputRange: [0, 0.01],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const countBump = useBump(done, 0.12);
  const pill = useRef<ComponentRef<typeof View>>(null);
  const prevStreak = useRef<number | null>(null);
  const [rise, setRise] = useState(0);
  const pillBump = useBump(rise);
  useEffect(() => {
    if (streakRose(prevStreak.current, streak) && recentlyDone()) {
      setRise((n) => n + 1);
      pill.current?.measureInWindow((x, y, w, h) => {
        if (w > 0) celebrate('streak', { x: x + w / 2, y: y + h / 2 });
      });
    }
    prevStreak.current = streak;
  }, [streak]);
  return (
    <View
      accessible
      accessibilityRole="summary"
      accessibilityLabel={text.label + (streak > 1 ? `. Racha de ${streak} días` : '')}
      style={styles.card}
    >
      <Animated.View style={{ transform: [{ scale: countBump }] }}>
        <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            stroke={RING_TRACK}
            strokeWidth={STROKE}
            fill="none"
          />
          <AnimatedCircle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            stroke={RING}
            strokeWidth={STROKE}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${C} ${C}`}
            strokeDashoffset={offset}
            strokeOpacity={ringOpacity}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
          <SvgText
            x={SIZE / 2}
            y={SIZE / 2 + 4}
            textAnchor="middle"
            fontSize={total >= 10 ? 11 : 13}
            fontFamily={fonts.display}
            fill={colors.heroText}
          >
            {`${done}/${total}`}
          </SvgText>
        </Svg>
      </Animated.View>
      <View style={styles.texts}>
        <Text style={styles.title} numberOfLines={fitLines(1)}>
          {text.title}
        </Text>
        <Text style={styles.detail} numberOfLines={fitLines(1)}>
          {text.detail}
        </Text>
      </View>
      {streak > 1 && (
        <View ref={pill} collapsable={false}>
          <Animated.View style={[styles.pill, { transform: [{ scale: pillBump }] }]}>
            <Text style={styles.pillText}>🔥 {streak}</Text>
          </Animated.View>
        </View>
      )}
    </View>
  );
}

// Colores del tema (0.67): bosque en claro, verde suave en oscuro.
const RING = colors.heroRing;
const RING_TRACK = colors.heroTrack;

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.heroBg,
    borderRadius: radius.xl,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  texts: { flex: 1, gap: 1 },
  title: { fontFamily: fonts.heading, fontSize: heading(16), color: colors.heroText },
  detail: { fontSize: 12, color: colors.heroSoft },
  pill: {
    backgroundColor: colors.sunflower,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pillText: { fontSize: 13, fontWeight: '700', color: colors.onSunflower },
});
