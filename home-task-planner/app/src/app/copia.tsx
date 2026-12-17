import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { backupSettings, disableAutoBackup, enableAutoBackup, shareBackup } from '@/backup/service';
import { Button, Card, FieldLabel } from '@/ui/components';
import { ErrorCard } from '@/ui/ErrorCard';
import { RecoveryCard } from '@/ui/RecoveryCard';
import { colors, spacing } from '@/ui/theme';

const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' })
    : 'nunca';

/** Copia de seguridad opcional y cifrada (espec. HU1.4). */
export default function Copia() {
  const [settings, setSettings] = useState(backupSettings);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);

  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const ok = await work();
      if (ok !== false) setMessage(done);
    } catch (e) {
      setError(e);
    } finally {
      setSettings(backupSettings());
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.body}>
        La copia guarda todo el hogar en un archivo cifrado con tu código de recuperación: sin el
        código nadie puede leerla. Es opcional; si compartes hogar, el servidor ya guarda los datos.
      </Text>

      <Card style={{ gap: spacing.md }}>
        <View style={styles.row}>
          <View style={{ flex: 1, gap: 2 }}>
            <FieldLabel>Copia diaria automática</FieldLabel>
            <Text style={styles.help}>
              {settings.enabled
                ? 'Se guarda al abrir la app, una vez al día, en la carpeta elegida.'
                : 'Elige una carpeta del móvil (o de una nube que aparezca en el selector).'}
            </Text>
          </View>
          <Switch
            accessibilityLabel="Copia diaria automática"
            value={settings.enabled}
            disabled={busy}
            onValueChange={(on) =>
              on
                ? void run(enableAutoBackup, 'Copia diaria activada y hecha.')
                : (disableAutoBackup(), setSettings(backupSettings()))
            }
            trackColor={{ true: colors.primary, false: colors.border }}
            thumbColor={colors.surface}
          />
        </View>
        {settings.enabled && (
          <Button
            label="Cambiar de carpeta"
            variant="secondary"
            disabled={busy}
            onPress={() => void run(enableAutoBackup, 'Carpeta cambiada y copia hecha.')}
          />
        )}
        <Text style={styles.help}>Última copia: {when(settings.lastAt)}.</Text>
        <Button
          label="Hacer una copia y guardarla…"
          variant={settings.enabled ? 'secondary' : 'primary'}
          disabled={busy}
          onPress={() => void run(shareBackup, 'Copia creada.')}
        />
        <Text style={styles.help}>
          Se abre el menú de compartir: guárdala en Drive, en Archivos o envíatela por correo.
        </Text>
      </Card>

      {busy && <ActivityIndicator color={colors.primary} />}
      {message && <Text style={styles.body}>{message}</Text>}
      {error !== null && <ErrorCard error={error} />}

      <RecoveryCard />

      <Button
        label="Restaurar una copia"
        variant="secondary"
        onPress={() => router.push('/recuperar')}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, gap: spacing.lg, paddingBottom: 60 },
  body: { fontSize: 14, lineHeight: 20, color: colors.ink },
  help: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
