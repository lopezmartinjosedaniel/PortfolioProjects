import { StyleSheet, Text, View } from 'react-native';

import { formatRelativeDay, type ISODate } from '@/domain/dates';
import { nextOnOrAfter, recurrenceLabel, type Recurrence } from '@/domain/recurrence';
import { DAY_SHORT } from '@/domain/time';

import { Chip, TextField } from './components';
import { colors, spacing } from './theme';

const NTHS: { value: 1 | 2 | 3 | 4 | -1; label: string }[] = [
  { value: 1, label: '1.º' },
  { value: 2, label: '2.º' },
  { value: 3, label: '3.º' },
  { value: 4, label: '4.º' },
  { value: -1, label: 'Último' },
];
const WORKDAYS = [0, 1, 2, 3, 4];
const WEEKEND = [5, 6];
const same = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i]);

type Props = {
  value: Recurrence;
  onChange: (value: Recurrence) => void;
  /** Texto del día del mes mientras se escribe. */
  dayText: string;
  onDayText: (text: string) => void;
  today: ISODate;
};

/** Elegir días concretos (HU4.5): días de la semana, un día de la semana al mes o un día del mes. */
export function RecurrencePicker({ value, onChange, dayText, onDayText, today }: Props) {
  const weekday = value.kind === 'monthWeekday' ? value.weekday : 5;
  const toggleDay = (d: number) => {
    if (value.kind !== 'weekdays') return;
    const days = value.days.includes(d) ? value.days.filter((x) => x !== d) : [...value.days, d];
    onChange({ kind: 'weekdays', days: days.sort((a, b) => a - b) });
  };
  const complete = value.kind !== 'weekdays' || value.days.length > 0;

  return (
    <View style={{ gap: spacing.sm }}>
      <View style={styles.chips}>
        <Chip
          label="Días de la semana"
          selected={value.kind === 'weekdays'}
          onPress={() => onChange({ kind: 'weekdays', days: [] })}
        />
        <Chip
          label="Un día de la semana al mes"
          selected={value.kind === 'monthWeekday'}
          onPress={() => onChange({ kind: 'monthWeekday', nth: 1, weekday })}
        />
        <Chip
          label="Un día del mes"
          selected={value.kind === 'monthDay'}
          onPress={() => onChange({ kind: 'monthDay', day: Number(dayText) || 1 })}
        />
      </View>

      {value.kind === 'weekdays' && (
        <>
          <View style={styles.chips}>
            {DAY_SHORT.map((label, d) => (
              <Chip
                key={label}
                label={label}
                selected={value.days.includes(d)}
                onPress={() => toggleDay(d)}
              />
            ))}
          </View>
          <View style={styles.chips}>
            <Chip
              label="Lun–Vie"
              selected={same(value.days, WORKDAYS)}
              onPress={() => onChange({ kind: 'weekdays', days: WORKDAYS })}
            />
            <Chip
              label="Fin de semana"
              selected={same(value.days, WEEKEND)}
              onPress={() => onChange({ kind: 'weekdays', days: WEEKEND })}
            />
          </View>
        </>
      )}

      {value.kind === 'monthWeekday' && (
        <>
          <View style={styles.chips}>
            {NTHS.map((n) => (
              <Chip
                key={n.value}
                label={n.label}
                selected={value.nth === n.value}
                onPress={() => onChange({ ...value, nth: n.value })}
              />
            ))}
          </View>
          <View style={styles.chips}>
            {DAY_SHORT.map((label, d) => (
              <Chip
                key={label}
                label={label}
                selected={value.weekday === d}
                onPress={() => onChange({ ...value, weekday: d })}
              />
            ))}
          </View>
        </>
      )}

      {value.kind === 'monthDay' && (
        <TextField
          label="Día del mes (1–31)"
          value={dayText}
          onChangeText={(t) => {
            const clean = t.replace(/[^0-9]/g, '').slice(0, 2);
            onDayText(clean);
            const day = Number(clean);
            if (day >= 1 && day <= 31) onChange({ kind: 'monthDay', day });
          }}
          keyboardType="number-pad"
        />
      )}

      <Text style={styles.hint}>
        {complete
          ? `${recurrenceLabel(value)}. La próxima, ${formatRelativeDay(nextOnOrAfter(value, today), today)}.` +
            (value.kind === 'monthDay' && value.day > 28
              ? ' Los meses más cortos, su último día.'
              : '')
          : 'Elige uno o varios días.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  hint: { fontSize: 12, color: colors.textSecondary },
});
