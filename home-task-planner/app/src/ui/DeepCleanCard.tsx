import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { deepProgress, deepState, settleDeep } from '@/db/deepClean';
import { useLocalSetting } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import type { ISODate } from '@/domain/dates';
import { DEEP_DISMISSED_KEY, deepSeason, offerDeep } from '@/domain/deepClean';

import { Button } from './components';
import { colors, radius, spacing } from './theme';

/**
 * Limpieza a fondo en Hoy (0.97, LF2 A): en marzo y octubre la propone (con «Ahora no» hasta la
 * próxima temporada) y, con un plan en curso, enseña cómo va. Al abrir Hoy arrastra lo de semanas
 * pasadas y cierra el plan si está todo hecho (el logro «A fondo» lo celebra el aviso de logros).
 */
export function DeepCleanCard({ today, version }: { today: ISODate; version: unknown }) {
  const dismissed = useLocalSetting(DEEP_DISMISSED_KEY);
  useEffect(() => {
    settleDeep(db, today, new Date());
  }, [today, version]);
  const state = useMemo(() => deepState(db), [version, today]);
  const progress = useMemo(() => deepProgress(db, today), [version, today]);

  if (progress) {
    const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
    const pending = progress.thisWeek.filter((i) => !i.done).slice(0, 3);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Limpieza a fondo: ${progress.done} de ${progress.total}, semana ${progress.week} de ${progress.weeks}`}
        onPress={() => router.push('/a-fondo')}
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.8 }]}
      >
        <Text style={styles.title}>🧽 Limpieza a fondo</Text>
        <Text style={styles.help}>
          {progress.done} de {progress.total} · semana {progress.week} de {progress.weeks}
        </Text>
        <View style={styles.bar}>
          <View style={[styles.fill, { width: `${pct}%` }]} />
        </View>
        {pending.map((i) => (
          <Text key={i.id} style={styles.item}>
            ☐ {i.title} · {i.minutes} min
          </Text>
        ))}
      </Pressable>
    );
  }

  if (!offerDeep(today, state, dismissed)) return null;
  const season = deepSeason(today)!;
  return (
    <View style={[styles.card, styles.offer]} accessibilityLiveRegion="polite">
      <Text style={styles.title}>🧽 ¿Limpieza a fondo {season.label}?</Text>
      <Text style={styles.help}>
        Lo que no está en el día a día (horno, juntas, cristales…), repartido en unas semanas.
      </Text>
      <View style={styles.actions}>
        <Button label="Planificar" onPress={() => router.push('/a-fondo')} />
        <Button
          label="Ahora no"
          variant="secondary"
          onPress={() => setLocal(db, DEEP_DISMISSED_KEY, season.id)}
          style={{ borderWidth: 0 }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
  },
  offer: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft },
  title: { fontSize: 15, fontWeight: '800', color: colors.ink },
  help: { fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  item: { fontSize: 14, color: colors.ink, minHeight: 24 },
  bar: { height: 8, borderRadius: radius.sm, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: 8, backgroundColor: colors.primary },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
});
