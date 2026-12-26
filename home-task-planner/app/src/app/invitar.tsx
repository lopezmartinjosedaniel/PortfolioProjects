import { useLocalSearchParams } from 'expo-router';
import { track } from '@/lib/usage';
import { useEffect, useState } from 'react';
import { ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { useHousehold, useMembers } from '@/db/hooks';
import { inviteToHousehold } from '@/sync/manager';
import { formatInviteCode, inviteLink } from '@/sync/invite';
import { syncConfigured } from '@/sync/supabase';
import { ChimneyLoader } from '@/ui/ChimneyLoader';
import { Button, Card, FieldLabel } from '@/ui/components';
import { ErrorCard } from '@/ui/ErrorCard';
import { colors, spacing } from '@/ui/theme';

type State =
  { kind: 'loading' } | { kind: 'ready'; token: string } | { kind: 'error'; message: string };

/** Crea una invitación de un solo uso y la muestra como QR, enlace y código. */
export default function Invitar() {
  useEffect(() => track('invitar.abierto'), []);
  const { member } = useLocalSearchParams<{ member?: string }>();
  const memberId = member ?? null;
  const person = useMembers().find((m) => m.id === memberId);
  const { household } = useHousehold();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!syncConfigured) return;
    let alive = true;
    inviteToHousehold(memberId)
      .then((token) => alive && setState({ kind: 'ready', token }))
      .catch(
        (e: unknown) =>
          alive && setState({ kind: 'error', message: e instanceof Error ? e.message : String(e) }),
      );
    return () => {
      alive = false;
    };
  }, [attempt, memberId]);

  if (!syncConfigured) {
    return (
      <View style={styles.content}>
        <Card>
          <Text style={styles.body}>
            Esta versión de la app no tiene configurado el servidor, así que no puede compartir
            hogar.
          </Text>
        </Card>
      </View>
    );
  }

  const retry = () => {
    setState({ kind: 'loading' });
    setAttempt((n) => n + 1);
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.body}>
        {person && !person.userId && !person.isMe
          ? `Para que ${person.name} use la app como la persona que ya está en el hogar, con su historial y sus tareas. En su móvil, en la bienvenida, toca «Me han invitado a un hogar». Sirve una sola vez y caduca en 48 horas.`
          : person
            ? `Para que ${person.name} vuelva a entrar en un móvil nuevo, conservando su historial. En ese móvil, en la bienvenida, toca «Me han invitado a un hogar». Su móvil anterior deja de tener acceso. Sirve una sola vez y caduca en 48 horas.`
            : 'La otra persona escanea el QR con la cámara (o toca el enlace que le envíes): se abre la página para instalar Hogarín y entrar con la invitación. Sirve una sola vez y caduca en 48 horas.'}
      </Text>
      {state.kind === 'loading' && <ChimneyLoader label="Preparando la invitación" showLabel />}
      {state.kind === 'error' && <ErrorCard error={state.message} onRetry={retry} />}
      {state.kind === 'ready' && (
        <>
          <View style={styles.qr}>
            <QRCode value={inviteLink(state.token)} size={220} />
          </View>
          <Card style={{ gap: spacing.xs }}>
            <FieldLabel>Código</FieldLabel>
            <Text selectable style={styles.code}>
              {formatInviteCode(state.token)}
            </Text>
          </Card>
          <Button
            label="Enviar el enlace"
            onPress={() => {
              track('invitar.compartido');
              void Share.share({
                // El enlace solo en su línea, para que las apps de mensajes lo dejen tocar.
                message: `Únete a «${household?.name ?? 'nuestro hogar'}» en Hogarín. Toca el enlace para instalar la app y entrar:\n\n${inviteLink(state.token)}\n\nSi ya la tienes, en la bienvenida toca «Me han invitado a un hogar» y escribe el código: ${formatInviteCode(state.token)}`,
              });
            }}
          />
          <Button label="Crear otra invitación" variant="secondary" onPress={retry} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 60 },
  body: { fontSize: 14, lineHeight: 20, color: colors.ink },
  qr: {
    alignSelf: 'center',
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: 16,
  },
  code: { fontSize: 20, fontWeight: '700', letterSpacing: 1, color: colors.ink },
});
