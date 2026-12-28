import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useLoadSharesRaw, useLocalSetting, useMe, useMembers } from '@/db/hooks';
import { LOAD_SHARES_SEEN_KEY, markSharesSeen, sharesNotice } from '@/db/loadShares';
import { parseLoadShares, sharesLabel } from '@/domain/loadShares';

import { Button } from './components';
import { colors, radius, spacing } from './theme';

/**
 * Aviso en Hoy (0.99, QE4 B): otra persona ha cambiado cómo repartís. Se ve en los demás móviles
 * hasta que se toca «Vale» o se abre la pantalla.
 */
export function LoadSharesCard() {
  const raw = useLoadSharesRaw();
  const seen = useLocalSetting(LOAD_SHARES_SEEN_KEY);
  const me = useMe();
  const people = useMembers();
  const by = sharesNotice(raw, seen, me?.id ?? null);
  if (!by || people.length < 2) return null;
  const who = people.find((p) => p.id === by)?.name ?? 'Alguien';
  const label = sharesLabel(
    people.map((p) => p.id),
    parseLoadShares(raw),
  );
  const names = people.map((p) => p.name).join(' / ');
  return (
    <View style={styles.card} accessibilityLiveRegion="polite">
      <Text style={styles.title}>⚖️ {who} ha cambiado cómo repartís</Text>
      <Text style={styles.help}>
        {label === 'A partes iguales'
          ? 'Ahora es a partes iguales.'
          : `Ahora: ${label} (${names}).`}{' '}
        El reparto de la semana ya lo tiene en cuenta.
      </Text>
      <View style={styles.actions}>
        <Button
          label="Ver"
          onPress={() => {
            markSharesSeen(db);
            router.push('/como-repartimos');
          }}
        />
        <Button
          label="Vale"
          variant="secondary"
          onPress={() => markSharesSeen(db)}
          style={{ borderWidth: 0 }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
  },
  title: { fontSize: 15, fontWeight: '800', color: colors.ink },
  help: { fontSize: 13, lineHeight: 19, color: colors.ink },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
});
