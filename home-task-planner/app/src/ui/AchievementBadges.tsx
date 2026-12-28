import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  ACHIEVEMENTS_DEMO_KEY,
  achievementsData,
  setAchievementsDemo,
  stopAchievementsDemo,
} from '@/db/achievementsData';
import { challengesData } from '@/db/challengesData';
import { db } from '@/db/client';
import { todayLists } from '@/db/views';
import { useLocalSetting, useTaskViews } from '@/db/hooks';
import { demoFrom, shortNumber, stepValue } from '@/domain/achievements';
import type { ISODate } from '@/domain/dates';

import { Button } from './components';
import { colors, radius, spacing } from './theme';

type IconName = keyof typeof Ionicons.glyphMap;

/** Icono de cada familia de logros, en el orden de FAMILIES. */
const ICONS: Record<string, IconName> = {
  aldia: 'checkmark-done',
  semanas: 'calendar',
  constancia: 'flame',
  tareas: 'list',
  horas: 'time',
  afondo: 'sparkles',
};

/**
 * Progreso › Logros (Hogar hasta la 0.95): una insignia por nivel, gris hasta conseguirla y a color después.
 * Toca para ver el detalle.
 */
export function AchievementBadges({ today }: { today: ISODate }) {
  const { views } = useTaskViews(today);
  const demoSetting = useLocalSetting(ACHIEVEMENTS_DEMO_KEY);
  const { list, totals, demo } = useMemo(
    () => achievementsData(db, today),
    // Se recalcula cuando cambian las tareas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today, views, demoSetting],
  );
  const lists = todayLists(views);
  const todayClear = lists.overdue.length + lists.today.length === 0;
  const challenges = useMemo(
    () => challengesData(db, today, todayClear),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today, views, todayClear],
  );
  const count = (period: string) => {
    const l = challenges.filter((c) => c.period === period);
    return `${l.filter((c) => c.done).length}/${l.length}`;
  };
  const got = list.reduce((n, p) => n + p.family.levels.filter((l) => p.value >= l).length, 0);
  const all = list.reduce((n, p) => n + p.family.levels.length, 0);

  const step = (familyId: string, dir: 1 | -1) => {
    const values = demoFrom(list);
    const p = list.find((x) => x.family.id === familyId)!;
    setAchievementsDemo(db, { ...values, [familyId]: stepValue(p.family.levels, p.value, dir) });
  };

  return (
    <View style={{ gap: spacing.sm }}>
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
            {demo ? ' · prueba' : ''}
          </Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
        </View>
        <Text style={styles.challenges}>
          Retos · hoy {count('dia')} · semana {count('semana')} · mes {count('mes')}
        </Text>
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
      {demo && (
        <View style={styles.demo}>
          <Text style={styles.demoTitle}>Modo de prueba de logros</Text>
          <Text style={styles.demoHelp}>
            Los valores son simulados y solo en este móvil: no se toca el historial ni se sincroniza
            nada. «+» lleva al siguiente nivel (Hoy lo celebra) y «−» lo quita.
          </Text>
          {list.map((p) => (
            <View key={p.family.id} style={styles.demoRow}>
              <Text style={styles.demoLabel}>
                {p.family.title}: {p.value}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Bajar ${p.family.title}`}
                onPress={() => step(p.family.id, -1)}
                style={styles.stepButton}
              >
                <Ionicons name="remove" size={20} color={colors.ink} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Subir ${p.family.title}`}
                onPress={() => step(p.family.id, 1)}
                style={styles.stepButton}
              >
                <Ionicons name="add" size={20} color={colors.ink} />
              </Pressable>
            </View>
          ))}
          <Button
            label="Salir del modo de prueba"
            variant="secondary"
            onPress={() => stopAchievementsDemo(db)}
          />
        </View>
      )}
    </View>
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
  challenges: { fontSize: 13, color: colors.textSecondary, marginBottom: spacing.xs },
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
  demo: {
    backgroundColor: colors.warningSoft,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  demoTitle: { fontSize: 15, fontWeight: '700', color: colors.warningText },
  demoHelp: { fontSize: 13, lineHeight: 19, color: colors.ink },
  demoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  demoLabel: { flex: 1, fontSize: 14, color: colors.ink },
  stepButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
