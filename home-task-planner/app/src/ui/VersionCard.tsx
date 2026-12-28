import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { db } from '@/db/client';
import { router } from 'expo-router';

import { isAdmin } from '@/db/admin';
import { useLocalSetting } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import { compareVersions } from '@/sync/serverSchema';
import {
  checkLatest,
  installedVersion,
  openDownloadPage,
  UPDATE_DISMISSED_KEY,
} from '@/lib/appUpdate';
import { setTestMode, TEST_MODE_KEY } from '@/lib/testMode';

import { Button, Card } from './components';
import { Logo } from './Logo';
import { colors, spacing } from './theme';

type State = 'idle' | 'checking' | 'latest' | 'newer' | 'failed';

/** Ajustes › Versión: la instalada y «Buscar actualizaciones». */
export function VersionCard() {
  const installed = installedVersion();
  const [state, setState] = useState<State>('idle');
  const [latest, setLatest] = useState<string | null>(null);
  // Modo de prueba oculto (solo admin): 7 toques seguidos en la versión.
  const taps = useRef({ count: 0, at: 0 });
  const [notAdmin, setNotAdmin] = useState(false);
  const testMode = useLocalSetting(TEST_MODE_KEY) === '1';
  const admin = isAdmin(db);
  const tapVersion = () => {
    const now = Date.now();
    taps.current.count = now - taps.current.at < 1500 ? taps.current.count + 1 : 1;
    taps.current.at = now;
    if (taps.current.count < 7) return;
    taps.current.count = 0;
    if (!admin) return setNotAdmin(true);
    setTestMode(true);
    router.push('/pruebas');
  };

  const check = async () => {
    setState('checking');
    const v = await checkLatest(new Date(), true);
    setLatest(v);
    if (!v) return setState('failed');
    if (compareVersions(v, installed) > 0) {
      // Si antes se dijo «Ahora no», buscar a mano lo vuelve a enseñar en Hoy.
      setLocal(db, UPDATE_DISMISSED_KEY, null);
      return setState('newer');
    }
    setState('latest');
  };

  return (
    <Card style={{ gap: spacing.sm }}>
      <Logo size={26} />
      {/* Siete toques abren el modo de prueba: para TalkBack es un texto, no un botón. */}
      <Pressable
        onPress={tapVersion}
        accessibilityRole="text"
        accessibilityLabel={`Tienes la versión ${installed}`}
      >
        <Text style={styles.text}>Tienes la versión {installed}.</Text>
      </Pressable>
      {notAdmin && (
        <Text style={styles.help}>
          El modo de prueba es solo para admins: quien creó el hogar y quien esa persona elija en
          Personas.
        </Text>
      )}
      {admin && testMode && (
        <Button
          label="Modo de prueba"
          variant="secondary"
          onPress={() => router.push('/pruebas')}
        />
      )}
      {state === 'latest' && <Text style={styles.help}>Es la última.</Text>}
      {state === 'newer' && <Text style={styles.text}>Hay una versión nueva: {latest}.</Text>}
      {state === 'failed' && (
        <Text style={styles.help}>
          No se pudo comprobar. Mira tu conexión e inténtalo otra vez.
        </Text>
      )}
      <Button
        label={state === 'checking' ? 'Buscando…' : 'Buscar actualizaciones'}
        variant="secondary"
        disabled={state === 'checking'}
        onPress={() => void check()}
      />
      <Button
        label="Abrir la página de descarga"
        variant={state === 'newer' ? 'primary' : 'secondary'}
        onPress={() => void openDownloadPage()}
      />
      {/* Licencias de las bibliotecas que usa la app (0.91, LC1). */}
      <Button
        label="Licencias de código abierto"
        variant="secondary"
        onPress={() => router.push('/licencias')}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 15, color: colors.ink },
  help: { fontSize: 13, lineHeight: 19, color: colors.textSecondary },
});
