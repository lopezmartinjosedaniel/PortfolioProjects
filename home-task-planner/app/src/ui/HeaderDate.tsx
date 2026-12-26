import { useState } from 'react';
import { StyleSheet, Text, View, type TextStyle } from 'react-native';

import type { ISODate } from '@/domain/dates';
import { headerDatesOf, pickHeaderDate } from '@/domain/dateNames';

/**
 * Fecha de la cabecera de Hoy en una línea (0.80, lienzo de UX 18, CB1): la más larga que cabe
 * («Sábado, 26 de diciembre», «Sáb, 26 dic» o «Sáb 26») sin reducir la letra, aunque el móvil
 * tenga letra grande o el idioma sea otro. Las tres se miden sin verse; TalkBack lee la larga.
 */
export function HeaderDate({ day, style }: { day: ISODate; style: TextStyle }) {
  const dates = headerDatesOf(day);
  const [lines, setLines] = useState<Record<string, number>>({});
  const measured = (text: string, n: number) =>
    setLines((l) => (l[text] === n ? l : { ...l, [text]: n }));
  const known = [dates.long, dates.short, dates.min].every((t) => lines[t] !== undefined);
  const shown = known ? pickHeaderDate(dates, (t) => lines[t] === 1) : dates.short;
  return (
    <View>
      <Text style={style} numberOfLines={1} accessibilityLabel={dates.long}>
        {shown}
      </Text>
      <View
        style={styles.measure}
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
      >
        {[dates.long, dates.short, dates.min].map((t) => (
          <Text key={t} style={style} onTextLayout={(e) => measured(t, e.nativeEvent.lines.length)}>
            {t}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  measure: { position: 'absolute', left: 0, right: 0, top: 0, opacity: 0 },
});
