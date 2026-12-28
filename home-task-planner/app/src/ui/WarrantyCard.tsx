import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { markWarrantySeen } from '@/db/appliances';
import { db } from '@/db/client';
import { useAppliances, useLocalSetting } from '@/db/hooks';
import { parseSeen, warrantyAlerts, WARRANTY_SEEN_KEY } from '@/domain/appliances';
import { formatDateWithYear, type ISODate } from '@/domain/dates';

import { Button } from './components';
import { colors, radius, spacing } from './theme';

/** Garantía a punto de acabar (0.98, MA): un mes antes, en Hoy, hasta que se toca «Vale». */
export function WarrantyCard({ today }: { today: ISODate }) {
  const list = useAppliances();
  const seen = parseSeen(useLocalSetting(WARRANTY_SEEN_KEY));
  const [first] = warrantyAlerts(list, today, seen);
  if (!first) return null;
  return (
    <View style={styles.card} accessibilityLiveRegion="polite">
      <Text style={styles.title}>⏳ La garantía de «{first.name}» acaba pronto</Text>
      <Text style={styles.help}>
        El {formatDateWithYear(first.until)}
        {first.days === 0 ? ' (hoy)' : first.days === 1 ? ' (mañana)' : ` (en ${first.days} días)`}.
        Si algo falla, mejor revisarlo antes.
      </Text>
      <View style={styles.actions}>
        <Button
          label="Ver aparato"
          onPress={() => router.push({ pathname: '/aparato', params: { id: first.id } })}
        />
        <Button
          label="Vale"
          variant="secondary"
          onPress={() => markWarrantySeen(db, first.id, first.until)}
          style={{ borderWidth: 0 }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.warningSoft,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
  },
  title: { fontSize: 15, fontWeight: '800', color: colors.ink },
  help: { fontSize: 13, lineHeight: 19, color: colors.ink },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
});
