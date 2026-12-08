import { Pressable, StyleSheet, Text, View } from 'react-native';

import { parseISODate, type ISODate } from '@/domain/dates';
import { DAY_SHORT } from '@/domain/time';

import { colors, radius, spacing } from '../theme';

/** `away`: vacaciones o ausencias de ese día («Vacaciones», «Fuera: Luis»). */
type DayInfo = { dots: string[]; forecastMinutes: number; away?: string | null };

type Props = {
  days: ISODate[];
  today: ISODate;
  selected: ISODate;
  info: (day: ISODate) => DayInfo;
  onSelect: (day: ISODate) => void;
};

/** Tira de 7 días: puntos de color de quién hizo algo y, en los futuros, minutos previstos. */
export function WeekStrip({ days, today, selected, info, onSelect }: Props) {
  return (
    <View style={styles.strip}>
      {days.map((day, i) => {
        const { dots, forecastMinutes, away } = info(day);
        const isSelected = day === selected;
        const future = day > today;
        return (
          <Pressable
            key={day}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`${DAY_SHORT[i]} ${parseISODate(day).getDate()}${away ? `, ${away}` : ''}`}
            onPress={() => onSelect(day)}
            style={[styles.day, isSelected && styles.daySelected]}
          >
            <Text style={[styles.weekday, isSelected && styles.onSelected]}>{DAY_SHORT[i]}</Text>
            <Text
              style={[
                styles.number,
                day === today && !isSelected && { color: colors.primary },
                isSelected && styles.onSelected,
              ]}
            >
              {parseISODate(day).getDate()}
            </Text>
            <View style={styles.dots}>
              {future ? (
                <Text style={[styles.minutes, isSelected && styles.onSelected]}>
                  {forecastMinutes > 0 ? `${forecastMinutes}′` : ' '}
                </Text>
              ) : (
                dots
                  .slice(0, 4)
                  .map((c, j) => (
                    <View
                      key={j}
                      style={[styles.dot, { backgroundColor: c }, isSelected && styles.dotRing]}
                    />
                  ))
              )}
            </View>
            {away && <View style={styles.away} />}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', gap: 4 },
  day: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    gap: 2,
    minHeight: 72,
    overflow: 'hidden',
  },
  away: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 5,
    backgroundColor: colors.vacation,
  },
  daySelected: { backgroundColor: colors.ink },
  weekday: { fontSize: 11, fontWeight: '600', color: colors.textSecondary },
  number: { fontSize: 17, fontWeight: '700', color: colors.ink },
  onSelected: { color: colors.surface },
  dots: { flexDirection: 'row', gap: 3, minHeight: 14, alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotRing: { borderWidth: 1, borderColor: colors.surface },
  minutes: { fontSize: 10, fontWeight: '600', color: colors.textSecondary },
});
