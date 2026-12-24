import { Linking, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useLocalSetting } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import { NOTICE_KEY, NOTICE_SEEN_KEY } from '@/lib/privacy';
import type { ServerNotice } from '@/sync/supabase';

import { colors, radius, spacing } from './theme';

/** Lee el aviso guardado; null si no hay o no tiene el formato esperado. */
export function parseNotice(raw: string | null): ServerNotice | null {
  if (!raw) return null;
  try {
    const n = JSON.parse(raw) as Partial<ServerNotice>;
    if (typeof n.id !== 'string' || typeof n.title !== 'string' || typeof n.body !== 'string')
      return null;
    const url = typeof n.url === 'string' && n.url.startsWith('https://') ? n.url : null;
    return { id: n.id, title: n.title, body: n.body, url };
  } catch {
    return null;
  }
}

/**
 * Aviso de incidente de seguridad (0.66, RGPD art. 34): lo publica el servidor y sale arriba en
 * Hoy hasta que la persona lo cierra con «Entendido».
 */
export function NoticeCard() {
  const notice = parseNotice(useLocalSetting(NOTICE_KEY));
  const seen = useLocalSetting(NOTICE_SEEN_KEY);
  if (!notice || seen === notice.id) return null;
  return (
    <View style={styles.card} accessibilityRole="alert">
      <Text style={styles.title}>{notice.title}</Text>
      <Text style={styles.body}>{notice.body}</Text>
      <View style={styles.actions}>
        {notice.url && (
          <Text
            accessibilityRole="link"
            style={styles.action}
            onPress={() => void Linking.openURL(notice.url as string)}
          >
            Más información
          </Text>
        )}
        <Text
          accessibilityRole="button"
          style={styles.action}
          onPress={() => setLocal(db, NOTICE_SEEN_KEY, notice.id)}
        >
          Entendido
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  title: { fontSize: 15, fontWeight: '800', color: colors.dangerText },
  body: { fontSize: 13, lineHeight: 19, color: colors.dangerText },
  actions: { flexDirection: 'row', gap: spacing.lg },
  action: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.dangerText,
    paddingVertical: spacing.xs,
  },
});
