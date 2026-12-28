import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useLocalSetting, useMe, useMembers, useRequests } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import type { ISODate } from '@/domain/dates';
import { NUDGE_MESSAGE, PRESENCE_DISMISSED_KEY, staleDays } from '@/domain/presence';

import { MemberBadge } from './MemberBadge';
import { colors, radius, spacing } from './theme';

/**
 * Aviso de Hoy (0.89, QA3.3): una persona lleva 3 días o más sin abrir Hogarín y tiene una
 * petición tuya que aún no ha visto. «Avisarle» abre compartir con un mensaje (QA3.4).
 */
export function PresenceCard({ today }: { today: ISODate }) {
  const me = useMe();
  const people = useMembers();
  const requests = useRequests();
  const dismissed = useLocalSetting(PRESENCE_DISMISSED_KEY);
  if (!me) return null;
  const hit = people
    .map((p) => ({ p, days: staleDays(p, me.id, me.seenHidden === true, today) }))
    .filter((x): x is { p: (typeof people)[number]; days: number } => x.days !== null)
    .map((x) => ({
      ...x,
      unseen: requests.filter(
        (r) =>
          r.status === 'open' &&
          r.fromMemberId === me.id &&
          r.toMemberId === x.p.id &&
          r.createdAt.slice(0, 10) >= (x.p.seenOn ?? ''),
      ).length,
    }))
    .find((x) => x.unseen > 0 && dismissed !== `${x.p.id}:${today}`);
  if (!hit) return null;
  const { p, days, unseen } = hit;
  return (
    <View style={styles.card}>
      <MemberBadge who={{ name: p.name, color: p.color }} size={28} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.text}>
          <Text style={{ fontWeight: '700' }}>
            {p.name} lleva {days} días sin abrir Hogarín.
          </Text>{' '}
          {unseen === 1
            ? 'Lo que le has pedido aún no lo ha visto.'
            : `Aún no ha visto ${unseen} peticiones tuyas.`}
        </Text>
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => void Share.share({ message: NUDGE_MESSAGE })}
          >
            <Text style={styles.action}>Avisarle</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => setLocal(db, PRESENCE_DISMISSED_KEY, `${p.id}:${today}`)}
          >
            <Text style={styles.dismiss}>Cerrar</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-start',
    backgroundColor: colors.warningSoft,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  text: { fontSize: 14, lineHeight: 20, color: colors.ink },
  actions: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.xs },
  action: { fontSize: 14, fontWeight: '700', color: colors.primary },
  dismiss: { fontSize: 14, fontWeight: '600', color: colors.inkMuted },
});
