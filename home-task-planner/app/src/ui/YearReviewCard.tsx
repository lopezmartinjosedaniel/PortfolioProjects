import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useLocalSetting } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import { yearReviewDue } from '@/domain/yearReview';
import { useToday } from '@/lib/useToday';

import { Button } from './components';
import { colors, fonts, heading, radius, spacing } from './theme';

export const YEAR_REVIEW_SEEN_KEY = 'resumen.anual.visto';

/**
 * Tarjeta en Hoy del 20 de diciembre al 6 de enero (0.68): «Tu año en casa está listo». Se
 * quita con «Ahora no» o al abrirlo; siempre queda en Estadísticas › Año.
 */
export function YearReviewCard({ hasHistory }: { hasHistory: boolean }) {
  const today = useToday();
  const seen = useLocalSetting(YEAR_REVIEW_SEEN_KEY);
  const year = yearReviewDue(today);
  if (year === null || !hasHistory || seen === String(year)) return null;
  const done = () => setLocal(db, YEAR_REVIEW_SEEN_KEY, String(year));
  return (
    <View style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">
        🎉 Tu {year} en casa está listo
      </Text>
      <Text style={styles.body}>
        Horas dedicadas, la tarea estrella, la mejor racha y el reparto, en unas tarjetas para pasar
        y compartir.
      </Text>
      <View style={styles.actions}>
        <View style={{ flex: 1 }}>
          <Button
            label="Verlo"
            onPress={() => {
              done();
              router.push({ pathname: '/tu-ano', params: { year: String(year) } });
            }}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Ahora no" variant="secondary" onPress={done} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.heroBg,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  title: { fontSize: heading(18), fontFamily: fonts.heading, color: colors.heroText },
  body: { fontSize: 14, lineHeight: 20, color: colors.heroText },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
});
