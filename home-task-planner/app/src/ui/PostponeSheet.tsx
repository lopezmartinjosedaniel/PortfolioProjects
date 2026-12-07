import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { addDays, parseISODate, toISODate, type ISODate } from '@/domain/dates';
import { postponeBy } from '@/domain/schedule';

import { Button } from './components';
import { colors, spacing } from './theme';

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
    <Modal visible={title !== null} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Cerrar" />
      <View style={styles.sheet}>
        <Text style={styles.kicker}>Aplazar</Text>
        <Text style={styles.title}>{title}</Text>
        <Button label="Mañana" variant="secondary" onPress={() => onPick(postponeBy(1, today))} />
        <Button
          label="En 3 días"
          variant="secondary"
          onPress={() => onPick(postponeBy(3, today))}
        />
        <Button label="Elegir fecha…" variant="secondary" onPress={pickDate} />
        <Button label="Cancelar" variant="secondary" onPress={onClose} style={{ borderWidth: 0 }} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(28, 35, 33, 0.45)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.primary,
  },
  title: { fontSize: 22, fontWeight: '700', color: colors.ink, marginBottom: spacing.xs },
});
