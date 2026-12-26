import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';

import { parseISODate, toISODate, type ISODate } from '@/domain/dates';

/** Abre el selector de fecha de Android. */
export function pickDate(initial: ISODate, onPick: (day: ISODate) => void, min?: ISODate) {
  DateTimePickerAndroid.open({
    value: parseISODate(initial),
    minimumDate: min ? parseISODate(min) : undefined,
    mode: 'date',
    onChange: (event, date) => {
      if (event.type === 'set' && date) onPick(toISODate(date));
    },
  });
}
