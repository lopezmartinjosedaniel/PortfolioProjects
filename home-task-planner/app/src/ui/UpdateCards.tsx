import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useLocalSetting, useMascotOn } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import { notesSince, pendingUpdate } from '@/domain/appVersion';
import {
  installedVersion,
  openDownloadPage,
  RELEASE_NOTES,
  UPDATE_DISMISSED_KEY,
  UPDATE_LATEST_KEY,
  UPDATE_SEEN_KEY,
} from '@/lib/appUpdate';
import { feedbackAvailable } from '@/lib/feedback';

import { DropInMascot } from './DropInMascot';
import { Button, Card } from './components';
import { colors, spacing } from './theme';

/** En Hoy: «Hay una versión nueva» y, tras actualizar, las novedades una vez. */
export function UpdateCards() {
  const installed = installedVersion();
  const latest = useLocalSetting(UPDATE_LATEST_KEY);
  const dismissed = useLocalSetting(UPDATE_DISMISSED_KEY);
  const seen = useLocalSetting(UPDATE_SEEN_KEY);
  const update = pendingUpdate(latest, installed, dismissed);
  const news = notesSince(RELEASE_NOTES, seen, installed);
  const mascot = useMascotOn();

  return (
    <>
      {update && (
        <Card style={styles.card}>
          <Text accessibilityRole="header" style={styles.title}>
            Hay una versión nueva: {update}
          </Text>
          <Text style={styles.body}>
            Tienes la {installed}. Descárgala e instálala encima: no se pierde nada.
          </Text>
          <View style={styles.row}>
            <Button label="Descargar" onPress={() => void openDownloadPage()} style={styles.grow} />
            <Button
              label="Ahora no"
              variant="secondary"
              onPress={() => setLocal(db, UPDATE_DISMISSED_KEY, update)}
              style={styles.grow}
            />
          </View>
        </Card>
      )}
      {news.length > 0 && (
        <Card style={styles.card}>
          <View style={styles.newsHead}>
            {mascot && <DropInMascot expression="surprised" size={48} />}
            <Text accessibilityRole="header" style={[styles.title, { flex: 1 }]}>
              Novedades de la {installed}
            </Text>
          </View>
          {news.map((n) => (
            <View key={n.version} style={{ gap: 2 }}>
              {news.length > 1 && <Text style={styles.version}>{n.version}</Text>}
              {n.cambios.map((c) => (
                <Text key={c} style={styles.body}>
                  • {c}
                </Text>
              ))}
            </View>
          ))}
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            {feedbackAvailable && (
              <Button
                label="¿Qué te parece?"
                variant="secondary"
                style={styles.grow}
                onPress={() => router.push('/sugerencia')}
              />
            )}
            <Button
              label="Entendido"
              variant="secondary"
              style={styles.grow}
              onPress={() => setLocal(db, UPDATE_SEEN_KEY, installed)}
            />
          </View>
        </Card>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm, borderLeftWidth: 5, borderLeftColor: colors.primary },
  title: { fontSize: 16, fontWeight: '700', color: colors.ink },
  newsHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  body: { fontSize: 14, lineHeight: 20, color: colors.ink },
  version: { fontSize: 13, fontWeight: '700', color: colors.textSecondary, marginTop: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.sm },
  grow: { flex: 1 },
});
