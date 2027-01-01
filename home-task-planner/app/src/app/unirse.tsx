import { CameraView, useCameraPermissions } from 'expo-camera';
import { track } from '@/lib/usage';
import { ChimneyLoader } from '@/ui/ChimneyLoader';
import { FIRST_STEPS_KEY } from '@/ui/FirstStepsCard';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useHousehold } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import { TOUR_KEY } from '@/domain/tour';
import { joinHousehold } from '@/sync/manager';
import { formatInviteCode, isDeviceInvite, parseInvite } from '@/sync/invite';
import { syncConfigured } from '@/sync/supabase';
import { Button, Card, TextField } from '@/ui/components';
import { ErrorCard } from '@/ui/ErrorCard';
import { colors, spacing } from '@/ui/theme';
import { alertSheet } from '@/ui/confirm';

/** Unirse a un hogar con el enlace, el QR o el código de una invitación. */
export default function Unirse() {
  const params = useLocalSearchParams<{ t?: string; d?: string }>();
  const { household } = useHousehold();
  const [code, setCode] = useState(params.t ?? '');
  const [name, setName] = useState('');
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [permission, requestPermission] = useCameraPermissions();

  const token = parseInvite(code);
  // Otro dispositivo de la misma persona (0.111, MD1): sin nombre, entras como tú.
  const device = isDeviceInvite(code) || (params.d === '1' && token !== null && token === params.t);
  const canJoin = token !== null && (device || name.trim().length > 0) && !busy;

  if (!syncConfigured) {
    return (
      <View style={styles.content}>
        <Card>
          <Text style={styles.body}>
            Esta versión de la app no tiene configurado el servidor, así que no puede compartir
            hogar. Instala el APK compilado con Supabase.
          </Text>
        </Card>
      </View>
    );
  }

  const scan = async () => {
    const granted = permission?.granted || (await requestPermission()).granted;
    if (granted) setScanning(true);
  };

  const join = async () => {
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      await joinHousehold(token, name, { device });
      // Hogar nuevo en este móvil: el tutorial sale aunque ya se viera con otro hogar (0.42.1).
      setLocal(db, TOUR_KEY, null);
      if (router.canDismiss()) router.dismissAll();
      setLocal(db, FIRST_STEPS_KEY, 'unido');
      track('hogar.unido');
      router.replace({ pathname: '/', params: { tour: 'unido' } });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const confirm = () => {
    if (!household) {
      join().catch(() => undefined);
      return;
    }
    alertSheet(
      'Cambiar de hogar',
      `Este móvil ya tiene el hogar «${household.name}». Al unirte se borra de este móvil y verás el hogar compartido.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Unirme', style: 'destructive', onPress: () => void join() },
      ],
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.body}>
        Pide a quien ya usa Hogarín que abra Hogar › Invitar a alguien. Escanea su QR, abre el
        enlace que te mande o escribe el código.
      </Text>

      {scanning ? (
        <View style={styles.camera}>
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => {
              if (parseInvite(data)) {
                setCode(data);
                setScanning(false);
              }
            }}
          />
        </View>
      ) : (
        <Button label="Escanear el QR" variant="secondary" onPress={() => void scan()} />
      )}
      {scanning && (
        <Button label="Cancelar" variant="secondary" onPress={() => setScanning(false)} />
      )}

      <TextField
        label="Código o enlace de invitación"
        value={code}
        onChangeText={setCode}
        placeholder="Código o enlace de la invitación"
      />
      {code.length > 0 && (
        <Text style={[styles.help, !token && { color: colors.danger }]}>
          {token ? `Código: ${formatInviteCode(token)}` : 'Ese código no es válido.'}
        </Text>
      )}
      {device ? (
        <Text style={styles.help}>
          Es un código para añadir este dispositivo: entrarás como la misma persona que en el otro,
          sin perderlo.
        </Text>
      ) : (
        <TextField
          label="Tu nombre"
          value={name}
          onChangeText={setName}
          placeholder="Por ejemplo, Luis"
        />
      )}

      {error && <ErrorCard error={error} />}
      {busy ? (
        <ChimneyLoader
          label={device ? 'Añadiendo este dispositivo' : 'Uniéndote al hogar'}
          showLabel
        />
      ) : (
        <Button
          label={device ? 'Añadir este dispositivo' : 'Unirme al hogar'}
          onPress={confirm}
          disabled={!canJoin}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 60 },
  body: { fontSize: 14, lineHeight: 20, color: colors.ink },
  help: { fontSize: 13, color: colors.inkMuted },
  camera: { height: 280, borderRadius: 16, overflow: 'hidden', backgroundColor: '#000' },
});
