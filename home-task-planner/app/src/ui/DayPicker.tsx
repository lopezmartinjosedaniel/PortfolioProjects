import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { addMonths, formatMonth, monthGrid, type ISOMonth } from '@/domain/calendar';
import { formatLongDate, type ISODate } from '@/domain/dates';
import { DAY_SHORT } from '@/domain/time';

import { colors, radius, spacing } from './theme';

type Props = {
  month: ISOMonth;
  onMonth: (month: ISOMonth) => void;
  today: ISODate;
  selected: ISODate[];
  /** Inicio de un tramo a medio elegir. */
  anchor?: ISODate | null;
  onTap: (day: ISODate) => void;
  /** Texto si ese día ya hay una ausencia o vacaciones («Ya estás fuera»), o null. */
  marked?: (day: ISODate) => string | null;
};

/**
 * Calendario para marcar días (ausencias y vacaciones, 0.36.0). Los días elegidos se rellenan;
 * los que ya tienen una ausencia llevan una barra abajo.
 */
export function DayPicker({ month, onMonth, today, selected, anchor, onTap, marked }: Props) {
  const isSel = new Set(selected);
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={styles.nav}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mes anterior"
          hitSlop={8}
          onPress={() => onMonth(addMonths(month, -1))}
          style={styles.arrow}
        >
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.month}>
          {formatMonth(month)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mes siguiente"
          hitSlop={8}
          onPress={() => onMonth(addMonths(month, 1))}
          style={styles.arrow}
        >
          <Ionicons name="chevron-forward" size={22} color={colors.ink} />
        </Pressable>
      </View>
      <View style={styles.week}>
        {DAY_SHORT.map((d) => (
          <Text key={d} style={styles.head}>
            {d}
          </Text>
        ))}
      </View>
      {monthGrid(month).map((week, w) => (
        <View key={w} style={styles.week}>
          {week.map((day, i) => {
            if (!day) return <View key={i} style={styles.cellEmpty} />;
            const on = isSel.has(day);
            const note = marked?.(day) ?? null;
            return (
              <Pressable
                key={day}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${formatLongDate(day)}${note ? `, ${note}` : ''}${
                  day === anchor ? ', inicio del tramo' : ''
                }`}
                onPress={() => onTap(day)}
                style={[
                  styles.cell,
                  on && styles.cellOn,
                  day === today && !on && styles.today,
                  day === anchor && styles.anchor,
                  day < today && !on && { opacity: 0.55 },
                ]}
              >
                <Text style={[styles.number, on && { color: colors.surface }]}>
                  {Number(day.slice(8, 10))}
                </Text>
                {note && <View style={styles.mark} />}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  month: { fontSize: 16, fontWeight: '700', color: colors.ink, textTransform: 'capitalize' },
  week: { flexDirection: 'row', gap: 4 },
  head: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  cellEmpty: { flex: 1, aspectRatio: 1 },
  cell: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: colors.background,
  },
  cellOn: { backgroundColor: colors.primary },
  today: { borderWidth: 2, borderColor: colors.primary },
  anchor: { borderWidth: 2, borderColor: colors.ink },
  number: { fontSize: 15, fontWeight: '700', color: colors.ink },
  mark: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 4,
    backgroundColor: colors.vacation,
  },
});
