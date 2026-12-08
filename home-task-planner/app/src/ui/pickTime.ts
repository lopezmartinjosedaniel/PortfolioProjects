import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';

import type { DayMinutes } from '@/domain/time';

/** Abre el selector de hora de Android (24 h). */
export function pickTime(initial: DayMinutes, onPick: (minutes: DayMinutes) => void) {
  const value = new Date();
  value.setHours(Math.floor(initial / 60), initial % 60, 0, 0);
  DateTimePickerAndroid.open({
    value,
    mode: 'time',
    is24Hour: true,
    onChange: (event, date) => {
      if (event.type === 'set' && date) onPick(date.getHours() * 60 + date.getMinutes());
    },
  });
}
