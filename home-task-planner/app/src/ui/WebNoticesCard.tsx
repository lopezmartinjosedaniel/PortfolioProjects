import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { db } from '@/db/client';
import { getHousehold, getMe } from '@/db/repo';
import { needsInstallHint } from '@/domain/installHint';
import { IS_WEB } from '@/lib/platform';
import { registerPushToken } from '@/sync/push';
import { askWebPushPermission, VAPID_PUBLIC_KEY, webPushState } from '@/sync/webPush';

import { Button, Card, FieldLabel } from './components';
import { colors, spacing } from './theme';

function standalone(): boolean {
  const nav = globalThis.navigator as (Navigator & { standalone?: boolean }) | undefined;
  return (
    nav?.standalone === true ||
    globalThis.matchMedia?.('(display-mode: standalone)').matches === true
  );
}

/**
 * Ajustes › Avisos en este navegador (0.114, tablero 53, PL7 A): solo en la versión web. Avisa
 * cuando alguien del hogar cambia algo; los recordatorios a una hora siguen siendo de Android.
 */
export function WebNoticesCard() {
  const [state, setState] = useState(webPushState);
  const [busy, setBusy] = useState(false);
  if (!IS_WEB || !VAPID_PUBLIC_KEY) return null;

  const iphoneFirst =
    state === 'unsupported' &&
    needsInstallHint({
      ua: navigator.userAgent,
      maxTouchPoints: navigator.maxTouchPoints ?? 0,
      standalone: standalone(),
    });

  const enable = async () => {
    setBusy(true);
    try {
      const next = await askWebPushPermission();
      setState(next);
      const household = getHousehold(db);
      const me = getMe(db);
      if (next === 'granted' && household && me) await registerPushToken(household.id, me.id, true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={styles.card}>
      <FieldLabel>Avisos en este navegador</FieldLabel>
      <Text style={styles.help}>
        {state === 'granted'
          ? 'Activados: te aviso cuando alguien del hogar marca o cambia algo. Los recordatorios a una hora solo están en la app de Android.'
          : state === 'denied'
            ? 'El navegador los tiene bloqueados para Hogarín. Puedes permitirlos en los ajustes del sitio (el candado junto a la dirección).'
            : iphoneFirst
              ? 'En el iPhone y el iPad, primero añade Hogarín a la pantalla de inicio (Compartir › «Añadir a pantalla de inicio») y ábrela desde su icono.'
              : state === 'unsupported'
                ? 'Este navegador no admite avisos.'
                : 'Te aviso cuando alguien del hogar marca o cambia algo, aunque tengas Hogarín cerrada. El aviso no dice qué ha pasado: lo ves al abrirla.'}
      </Text>
      {state === 'default' && (
        <Button label="Activar avisos" onPress={() => void enable()} disabled={busy} />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  help: { fontSize: 13, lineHeight: 18, color: colors.textSecondary },
});
