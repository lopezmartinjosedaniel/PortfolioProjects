import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useLocalSetting } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import { needsInstallHint } from '@/domain/installHint';
import { IS_WEB } from '@/lib/platform';

import { Button, Card } from './components';
import { colors, spacing } from './theme';

export const INSTALL_HINT_KEY = 'web.instalar.visto';

function standalone(): boolean {
  const nav = globalThis.navigator as (Navigator & { standalone?: boolean }) | undefined;
  return (
    nav?.standalone === true ||
    globalThis.matchMedia?.('(display-mode: standalone)').matches === true
  );
}

/**
 * Versión web en iPhone o iPad (0.113, tablero 53, PL5 B): pide añadirla a la pantalla de inicio,
 * porque Safari borra los datos de las webs que no se abren en una semana.
 */
export function InstallHint() {
  const seen = useLocalSetting(INSTALL_HINT_KEY);
  if (!IS_WEB || seen) return null;
  const nav = globalThis.navigator;
  if (
    !nav ||
    !needsInstallHint({
      ua: nav.userAgent,
      maxTouchPoints: nav.maxTouchPoints ?? 0,
      standalone: standalone(),
    })
  ) {
    return null;
  }
  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <Ionicons name="share-outline" size={22} color={colors.primaryDark} />
        <Text style={styles.title}>Añade Hogarín a la pantalla de inicio</Text>
      </View>
      <Text style={styles.body}>
        Toca Compartir y luego «Añadir a pantalla de inicio». Se abrirá como una app y Safari no
        borrará tus datos si pasas unos días sin entrar.
      </Text>
      <Button
        label="Entendido"
        variant="secondary"
        onPress={() => setLocal(db, INSTALL_HINT_KEY, '1')}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink },
  body: { fontSize: 14, lineHeight: 20, color: colors.ink },
});
