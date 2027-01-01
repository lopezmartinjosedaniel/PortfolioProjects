import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { deepProgress } from '@/db/deepClean';
import { useAppliances, useLocalSetting } from '@/db/hooks';
import { parseSeen, warrantyAlerts, WARRANTY_SEEN_KEY } from '@/domain/appliances';
import { casaTools, MOVED_TOOLS_NOTICE } from '@/domain/casaTools';
import type { ISODate } from '@/domain/dates';
import { deepSeason } from '@/domain/deepClean';
import { MOVED_TOOLS_TIP } from '@/lib/UpdateBridge';

import { ListGroup, ListRow } from './ListGroup';
import { colors, radius, spacing } from './theme';
import { useIdeas } from './useIdeas';
import { useTip } from './useTip';

/**
 * «Para la casa» (0.106, lienzo de UX 51.2, MV5 B): A fondo, Mantenimiento e Ideas para tu casa
 * en filas de lista, todas a la vista. Con algo pendiente, la fila lleva el aviso; si no, para qué
 * sirve. Tras actualizar, un aviso de una vez dice dónde están las que salieron de Casa (MV6 A).
 */
export function CasaTools({ today, version }: { today: ISODate; version: unknown }) {
  const appliances = useAppliances();
  const seen = parseSeen(useLocalSetting(WARRANTY_SEEN_KEY));
  const deep = useMemo(() => deepProgress(db, today), [today, version]);
  const { fresh } = useIdeas(today);
  const moved = useTip(MOVED_TOOLS_TIP);
  const tools = casaTools({
    warranties: warrantyAlerts(appliances, today, seen).length,
    deep: deep ? { done: deep.done, total: deep.total } : null,
    deepSeason: deepSeason(today)?.label ?? null,
    ideas: fresh,
  });
  return (
    <View style={styles.wrap}>
      {moved.show && (
        <View style={styles.notice}>
          <Ionicons name="grid-outline" size={20} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.noticeTitle}>Hemos ordenado las herramientas</Text>
            <Text style={styles.noticeBody}>{MOVED_TOOLS_NOTICE}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar el aviso"
            hitSlop={12}
            onPress={moved.dismiss}
          >
            <Ionicons name="close" size={20} color={colors.textSecondary} />
          </Pressable>
        </View>
      )}
      <ListGroup title="Para la casa">
        {tools.map((t) => (
          <ListRow
            key={t.id}
            icon={t.icon as never}
            label={t.label}
            badge={t.badge}
            value={t.badge ? undefined : t.hint}
            hint={t.hint}
            onPress={() => router.push(t.route as never)}
          />
        ))}
      </ListGroup>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.primarySoft,
  },
  noticeTitle: { fontSize: 14, fontWeight: '800', color: colors.ink },
  noticeBody: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
});
