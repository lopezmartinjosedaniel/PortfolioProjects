import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Text as SvgText } from 'react-native-svg';

import { durationLabel } from '@/domain/weekPlan';

import { colors, fonts, radius, spacing } from './theme';

const SIZE = 72;
const STROKE = 8;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;

/** Texto de la tarjeta del día (0.57), aparte para probarlo. */
export function dayHeroText({
  done,
  total,
  pendingMinutes,
  pending,
  overdue,
}: {
  done: number;
  total: number;
  pendingMinutes: number;
  pending: number;
  overdue: number;
}): { title: string; detail: string; label: string } {
  const title = pending === 0 ? '¡Todo hecho!' : `Quedan ${durationLabel(pendingMinutes)}`;
  const parts = [`${pending} ${pending === 1 ? 'tarea' : 'tareas'}`];
  if (overdue > 0) parts.push(`${overdue} ${overdue === 1 ? 'vencida' : 'vencidas'}`);
  return {
    title,
    detail: pending === 0 ? `${done} de ${total} hechas` : parts.join(' · '),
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
  streak,
}: {
  done: number;
  total: number;
  pendingMinutes: number;
  pending: number;
  overdue: number;
  streak: number;
}) {
  const progress = total > 0 ? Math.min(1, done / total) : 0;
  const text = dayHeroText({ done, total, pendingMinutes, pending, overdue });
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
          y={SIZE / 2 + 6}
          textAnchor="middle"
          fontSize={17}
          fontFamily={fonts.display}
          fill="#FFFFFF"
        >
          {`${done}/${total}`}
        </SvgText>
      </Svg>
      <View style={styles.texts}>
        <Text style={styles.title}>{text.title}</Text>
        <Text style={styles.detail}>{text.detail}</Text>
        {streak > 1 && (
          <View style={styles.pill}>
            <Text style={styles.pillText}>Racha de {streak} días</Text>
          </View>
        )}
      </View>
    </View>
  );
}

// Colores fijos sobre el bosque: se leen igual con el tema claro y el oscuro.
const FOREST = '#1F5A41';
const RING = '#8FD8B4';
const RING_TRACK = 'rgba(63,163,122,0.35)';

const styles = StyleSheet.create({
  card: {
    backgroundColor: FOREST,
    borderRadius: radius.xl + 4,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  texts: { flex: 1, gap: 4 },
  title: { fontFamily: fonts.heading, fontSize: 20, color: '#FFFFFF' },
  detail: { fontSize: 13, color: '#D5ECE0' },
  pill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.sunflower,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginTop: 2,
  },
  pillText: { fontSize: 12, fontWeight: '700', color: colors.onSunflower },
});
