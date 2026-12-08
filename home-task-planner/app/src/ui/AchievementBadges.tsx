import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { achievementsData } from '@/db/achievementsData';
import { db } from '@/db/client';
import { useTaskViews } from '@/db/hooks';
import { shortNumber } from '@/domain/achievements';
import type { ISODate } from '@/domain/dates';

import { colors, radius, spacing } from './theme';

type IconName = keyof typeof Ionicons.glyphMap;

/** Icono de cada familia de logros, en el orden de FAMILIES. */
const ICONS: Record<string, IconName> = {
  aldia: 'checkmark-done',
  semanas: 'calendar',
  constancia: 'flame',
  tareas: 'list',
  horas: 'time',
};

/**
 * Hogar › Logros: una insignia por nivel, gris hasta conseguirla y a color después.
 * Toca para ver el detalle.
 */
export function AchievementBadges({ today }: { today: ISODate }) {
  const { views } = useTaskViews(today);
  const { list, totals } = useMemo(
    () => achievementsData(db, today),
    // Se recalcula cuando cambian las tareas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today, views],
  );
  const got = list.reduce((n, p) => n + p.family.levels.filter((l) => p.value >= l).length, 0);
  const all = list.reduce((n, p) => n + p.family.levels.length, 0);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Logros del hogar: ${got} de ${all}. Ver el detalle`}
      onPress={() => router.push('/logros')}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
    >
      <View style={styles.header}>
        <Text style={styles.summary}>
          {got} de {all} · racha al día: {totals.runs.current}{' '}
          {totals.runs.current === 1 ? 'día' : 'días'}
        </Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
      </View>
      {list.map((p, i) => {
        const color = colors.badges[i % colors.badges.length];
        return (
          <View key={p.family.id} style={styles.row}>
            <Ionicons
              name={ICONS[p.family.id] ?? 'star'}
              size={18}
              color={p.reached ? color : colors.control}
              style={styles.icon}
            />
            <View style={styles.badges}>
              {p.family.levels.map((l) => {
                const on = p.value >= l;
                return (
                  <View
                    key={l}
                    accessibilityLabel={`${p.family.label(l)}: ${on ? 'conseguido' : 'pendiente'}`}
                    style={[
                      styles.badge,
                      on ? { backgroundColor: color } : { backgroundColor: colors.track },
                    ]}
                  >
                    <Text
                      style={[styles.badgeText, { color: on ? colors.onBadge : colors.control }]}
                    >
                      {shortNumber(l)}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        );
      })}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.xs },
  summary: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  icon: { width: 20 },
  badges: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: {
    minWidth: 32,
    height: 28,
    paddingHorizontal: 6,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 12, fontWeight: '700' },
});
