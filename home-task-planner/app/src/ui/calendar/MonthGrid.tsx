import { Pressable, StyleSheet, Text, View } from 'react-native';

import { parseISODate, type ISODate } from '@/domain/dates';
import { shadeLevel, type ISOMonth, monthGrid, SHADE_LIMITS } from '@/domain/calendar';
import { DAY_SHORT } from '@/domain/time';

import { colors, radius, spacing } from '../theme';

type Props = {
  month: ISOMonth;
  today: ISODate;
  selected: ISODate | null;
  doneMinutes: (day: ISODate) => number;
  forecastMinutes: (day: ISODate) => number;
  onSelect: (day: ISODate) => void;
};

/**
 * Cuadrícula del mes (espec. HU12.1): los días pasados se colorean por los minutos
 * hechos (5 tonos de verde, más oscuro = más tiempo); los futuros llevan borde
 * discontinuo y los minutos previstos.
 */
export function MonthGrid({
  month,
  today,
  selected,
  doneMinutes,
  forecastMinutes,
  onSelect,
}: Props) {
  return (
    <View style={{ gap: 4 }}>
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
            if (!day) return <View key={i} style={styles.empty} />;
            const future = day > today;
            const done = future ? 0 : doneMinutes(day);
            const level = shadeLevel(done);
            const dark = level >= 4;
            const planned = day >= today ? forecastMinutes(day) : 0;
            return (
              <Pressable
                key={day}
                accessibilityRole="button"
                accessibilityState={{ selected: day === selected }}
                accessibilityLabel={`Día ${parseISODate(day).getDate()}: ${
                  future ? `${planned} minutos previstos` : `${done} minutos hechos`
                }`}
                onPress={() => onSelect(day)}
                style={[
                  styles.cell,
                  future
                    ? styles.future
                    : { backgroundColor: level ? colors.shades[level - 1] : colors.surface },
                  day === today && styles.today,
                  day === selected && styles.selected,
                ]}
              >
                <Text style={[styles.number, dark && { color: colors.surface }]}>
                  {parseISODate(day).getDate()}
                </Text>
                <Text style={[styles.minutes, dark && { color: colors.surface }]}>
                  {future ? (planned > 0 ? `${planned}′` : '') : done > 0 ? `${done}′` : ''}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}
      <View style={styles.legend} accessibilityLabel="Leyenda: minutos hechos, de menos a más">
        <Text style={styles.legendText}>Minutos hechos:</Text>
        {colors.shades.map((c, i) => (
          <View key={c} style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: c }]} />
            <Text style={styles.legendText}>
              {i === 0
                ? `≤${SHADE_LIMITS[0]}`
                : i < 4
                  ? `≤${SHADE_LIMITS[i]}`
                  : `>${SHADE_LIMITS[3]}`}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', gap: 4 },
  head: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  empty: { flex: 1, aspectRatio: 0.9 },
  cell: {
    flex: 1,
    aspectRatio: 0.9,
    borderRadius: radius.sm - 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  future: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  today: { borderWidth: 2, borderStyle: 'solid', borderColor: colors.primary },
  selected: { borderWidth: 2, borderStyle: 'solid', borderColor: colors.ink },
  number: { fontSize: 14, fontWeight: '700', color: colors.ink },
  minutes: { fontSize: 10, fontWeight: '600', color: colors.inkMuted },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  legendText: { fontSize: 11, color: colors.textSecondary },
});
