import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { StyleSheet, Text } from 'react-native';

import { addDays, parseISODate, toISODate, type ISODate } from '@/domain/dates';
import { postponeBy } from '@/domain/schedule';

import { Button } from './components';
import { BottomSheet } from './BottomSheet';
import { colors, fonts, spacing, heading } from './theme';

type Props = {
  title: string | null;
  today: ISODate;
  onPick: (until: ISODate) => void;
  onClose: () => void;
};

/** Hoja inferior para aplazar: mañana, en 3 días o una fecha concreta. */
export function PostponeSheet({ title, today, onPick, onClose }: Props) {
  const pickDate = () => {
    DateTimePickerAndroid.open({
      value: parseISODate(addDays(today, 1)),
      minimumDate: parseISODate(addDays(today, 1)),
      mode: 'date',
      onChange: (event, date) => {
        if (event.type === 'set' && date) onPick(toISODate(date));
      },
    });
  };
  return (
    <BottomSheet visible={title !== null} onClose={onClose} style={styles.sheet}>
      <Text style={styles.kicker} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        Aplazar
      </Text>
      <Text style={styles.title}>{title}</Text>
      <Button label="Mañana" variant="secondary" onPress={() => onPick(postponeBy(1, today))} />
      <Button label="En 3 días" variant="secondary" onPress={() => onPick(postponeBy(3, today))} />
      <Button label="Elegir fecha…" variant="secondary" onPress={pickDate} />
      <Button label="Cancelar" variant="secondary" onPress={onClose} style={{ borderWidth: 0 }} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: {
    gap: spacing.md,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.primary,
  },
  title: {
    fontSize: heading(22),
    fontFamily: fonts.heading,
    color: colors.ink,
    marginBottom: spacing.xs,
  },
});
