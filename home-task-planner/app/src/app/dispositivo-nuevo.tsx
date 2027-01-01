import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { inviteMyDevice } from '@/sync/manager';
import { deviceInviteLink, formatInviteCode } from '@/sync/invite';
import { ChimneyLoader } from '@/ui/ChimneyLoader';
import { Button, Card, FieldLabel } from '@/ui/components';
import { ErrorCard } from '@/ui/ErrorCard';
import { colors, spacing } from '@/ui/theme';

type State =
  { kind: 'loading' } | { kind: 'ready'; token: string } | { kind: 'error'; message: string };

/**
 * Añadir otro dispositivo (0.111, lienzo de UX 35, MD1 A): un QR de un solo uso y 10 minutos
 * para entrar en la tablet (u otro móvil) como la misma persona, sin perder este.
 */
export default function DispositivoNuevo() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    inviteMyDevice()
      .then((token) => alive && setState({ kind: 'ready', token }))
      .catch(
        (e: unknown) =>
          alive && setState({ kind: 'error', message: e instanceof Error ? e.message : String(e) }),
      );
    return () => {
      alive = false;
    };
  }, [attempt]);

  const retry = () => {
    setState({ kind: 'loading' });
    setAttempt((n) => n + 1);
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.body}>
        Instala Hogarín en el otro dispositivo y, en la bienvenida, toca «Me han invitado a un
        hogar» › «Escanear el QR». Entrarás como tú, sin perder este. Vale 10 minutos y una sola
        vez.
      </Text>
      {state.kind === 'loading' && <ChimneyLoader label="Preparando el código" showLabel />}
      {state.kind === 'error' && <ErrorCard error={state.message} onRetry={retry} />}
      {state.kind === 'ready' && (
        <>
          <View style={styles.qr}>
            <QRCode value={deviceInviteLink(state.token)} size={220} />
          </View>
          <Card style={{ gap: spacing.xs }}>
            <FieldLabel>Código</FieldLabel>
            <Text selectable style={styles.code}>
              {formatInviteCode(state.token)}
            </Text>
          </Card>
          <Text style={styles.help}>
            No lo compartas con nadie más: quien lo use entra como tú. Si pasan los 10 minutos, crea
            otro.
          </Text>
          <Button label="Crear otro código" variant="secondary" onPress={retry} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 60 },
  body: { fontSize: 14, lineHeight: 20, color: colors.ink },
  help: { fontSize: 12, lineHeight: 17, color: colors.textSecondary },
  qr: {
    alignSelf: 'center',
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: 16,
  },
  code: { fontSize: 20, fontWeight: '700', letterSpacing: 1, color: colors.ink },
});
