import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { deepProgress } from '@/db/deepClean';
import { useAppliances, useLocalSetting, usePurchases } from '@/db/hooks';
import { parseSeen, warrantyAlerts, WARRANTY_SEEN_KEY } from '@/domain/appliances';
import { casaTools } from '@/domain/casaTools';
import type { ISODate } from '@/domain/dates';
import { deepSeason } from '@/domain/deepClean';

import { colors, radius, spacing } from './theme';
import { useIdeas } from './useIdeas';

/**
 * Fila «Herramientas de la casa» (0.103, VC1–VC4): Visitas, A fondo, Mantenimiento, Gastos y
 * Bajar el ritmo con icono y nombre, en una línea que se desliza. Solo llevan aviso cuando hay
 * algo que hacer.
 */
export function CasaTools({ today, version }: { today: ISODate; version: unknown }) {
  const { missing } = usePurchases(today.slice(0, 7), today);
  const appliances = useAppliances();
  const seen = parseSeen(useLocalSetting(WARRANTY_SEEN_KEY));
  const deep = useMemo(() => deepProgress(db, today), [today, version]);
  const { fresh } = useIdeas(today);
  const tools = casaTools({
    missingCosts: missing.length,
    warranties: warrantyAlerts(appliances, today, seen).length,
    deep: deep ? { done: deep.done, total: deep.total } : null,
    deepSeason: deepSeason(today)?.label ?? null,
    ideas: fresh,
  });
  return (
    <View style={styles.wrap}>
      <Text accessibilityRole="header" style={styles.label}>
        HERRAMIENTAS DE LA CASA
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {tools.map((t) => (
          <Pressable
            key={t.id}
            accessibilityRole="button"
            accessibilityLabel={t.badge ? `${t.label}, ${t.badge}` : t.label}
            accessibilityHint={t.hint}
            onPress={() => router.push(t.route as never)}
            style={({ pressed }) => [
              styles.chip,
              t.badge && styles.chipOn,
              pressed && { opacity: 0.75 },
            ]}
          >
            <Ionicons name={t.icon as never} size={17} color={colors.ink} />
            <Text style={styles.chipText}>{t.label}</Text>
            {t.badge && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{t.badge}</Text>
              </View>
            )}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  label: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: colors.textSecondary,
  },
  row: { gap: spacing.sm, paddingRight: spacing.md },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipOn: { borderColor: colors.primary },
  chipText: { fontSize: 15, fontWeight: '700', color: colors.ink },
  badge: {
    backgroundColor: colors.warningSoft,
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  badgeText: { fontSize: 12, fontWeight: '800', color: colors.warningText },
});
