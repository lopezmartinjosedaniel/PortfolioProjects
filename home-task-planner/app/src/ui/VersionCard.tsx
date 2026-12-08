import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { db } from '@/db/client';
import { setLocal } from '@/db/personalRepo';
import { compareVersions } from '@/sync/serverSchema';
import {
  checkLatest,
  installedVersion,
  openDownloadPage,
  UPDATE_DISMISSED_KEY,
} from '@/lib/appUpdate';

import { Button, Card } from './components';
import { colors, spacing } from './theme';

type State = 'idle' | 'checking' | 'latest' | 'newer' | 'failed';

/** Hogar › Versión: la instalada y «Buscar actualizaciones». */
export function VersionCard() {
  const installed = installedVersion();
  const [state, setState] = useState<State>('idle');
  const [latest, setLatest] = useState<string | null>(null);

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
      <Text style={styles.text}>Tienes la versión {installed}.</Text>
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
    </Card>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 15, color: colors.ink },
  help: { fontSize: 13, lineHeight: 19, color: colors.textSecondary },
});
