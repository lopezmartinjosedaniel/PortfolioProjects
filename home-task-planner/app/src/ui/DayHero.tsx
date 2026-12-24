import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Text as SvgText } from 'react-native-svg';

import { durationLabel } from '@/domain/weekPlan';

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
  return (
    <View
      accessible
      accessibilityRole="summary"
      accessibilityLabel={text.label + (streak > 1 ? `. Racha de ${streak} días` : '')}
      style={styles.card}
    >
      <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          stroke={RING_TRACK}
          strokeWidth={STROKE}
          fill="none"
        />
        {progress > 0 && (
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            stroke={RING}
            strokeWidth={STROKE}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${C * progress} ${C}`}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        )}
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
      <View style={styles.texts}>
        <Text style={styles.title} numberOfLines={fitLines(1)}>
          {text.title}
        </Text>
        <Text style={styles.detail} numberOfLines={fitLines(1)}>
          {text.detail}
        </Text>
      </View>
      {streak > 1 && (
        <View style={styles.pill}>
          <Text style={styles.pillText}>🔥 {streak}</Text>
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
