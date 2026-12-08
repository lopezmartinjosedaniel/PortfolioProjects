import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  ACHIEVEMENTS_DEMO_KEY,
  ACHIEVEMENTS_SEEN_KEY,
  achievementsData,
} from '@/db/achievementsData';
import { db } from '@/db/client';
import { useLocalSetting } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import type { TaskView } from '@/db/views';
import { describeId, unlockedIds } from '@/domain/achievements';
import type { ISODate } from '@/domain/dates';

import { Button, Card } from './components';
import { colors, spacing } from './theme';

/** En Hoy: los logros del hogar conseguidos desde la última vez, hasta que se ven. */
export function AchievementCard({ today, views }: { today: ISODate; views: TaskView[] }) {
  const seenSetting = useLocalSetting(ACHIEVEMENTS_SEEN_KEY);
  const demo = useLocalSetting(ACHIEVEMENTS_DEMO_KEY);
  // Se recalcula cuando cambian las tareas (al completar, deshacer o sincronizar).
  const unlocked = useMemo(
    () => unlockedIds(achievementsData(db, today).list),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today, views, demo],
  );

  // La primera vez se dan por vistos los que ya había: solo se celebran los nuevos.
  useEffect(() => {
    if (seenSetting === null) setLocal(db, ACHIEVEMENTS_SEEN_KEY, unlocked.join(',') || '-');
  }, [seenSetting, unlocked]);

  if (seenSetting === null) return null;
  const seen = new Set(seenSetting.split(','));
  const fresh = unlocked.filter((id) => !seen.has(id));
  if (fresh.length === 0) return null;
  const markSeen = () => setLocal(db, ACHIEVEMENTS_SEEN_KEY, [...seen, ...fresh].join(','));

  return (
    <Card style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>
        {fresh.length === 1 ? 'Nuevo logro del hogar' : 'Nuevos logros del hogar'}
        {demo ? ' (prueba)' : ''}
      </Text>
      {fresh.slice(-3).map((id) => (
        <Text key={id} style={styles.body}>
          ★ {describeId(id)}
        </Text>
      ))}
      <View style={styles.row}>
        <Button
          label="Ver logros"
          onPress={() => {
            markSeen();
            router.push('/logros');
          }}
          style={styles.grow}
        />
        <Button label="¡Bien!" variant="secondary" onPress={markSeen} style={styles.grow} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm, borderLeftWidth: 5, borderLeftColor: colors.statusPending },
  title: { fontSize: 16, fontWeight: '700', color: colors.ink },
  body: { fontSize: 14, lineHeight: 20, color: colors.ink },
  row: { flexDirection: 'row', gap: spacing.sm },
  grow: { flex: 1 },
});
