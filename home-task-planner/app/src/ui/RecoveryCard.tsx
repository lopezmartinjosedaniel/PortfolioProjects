import { useEffect, useState } from 'react';
import { AppState, Share, StyleSheet, Text, View } from 'react-native';

import { formatRecoveryCode } from '@/domain/recovery';
import { ensureRecoveryCode, newRecoveryCode } from '@/lib/secrets';
import { useSecureScreen } from '@/lib/secureScreen';
import { isExtraDevice, syncNow } from '@/sync/manager';

import { Button, Card, FieldLabel } from './components';
import { colors, spacing } from './theme';
import { alertSheet } from './confirm';

/**
 * Código de recuperación de este móvil (espec. HU1.1): recupera el hogar en otro
 * móvil y descifra las copias de seguridad. Se muestra a petición.
 */
export function RecoveryCard({ allowRegenerate = false }: { allowRegenerate?: boolean }) {
  // Otro dispositivo de la misma persona (0.111, MD1): el código está en el principal.
  if (isExtraDevice()) {
    return (
      <Card style={{ gap: spacing.xs }}>
        <FieldLabel>Código de recuperación</FieldLabel>
        <Text style={{ fontSize: 14, lineHeight: 20, color: colors.ink }}>
          Este dispositivo es uno más de tu persona: el código de recuperación está en tu
          dispositivo principal (Hogar › tu fila › Tus dispositivos).
        </Text>
      </Card>
    );
  }
  return <OwnRecoveryCard allowRegenerate={allowRegenerate} />;
}

function OwnRecoveryCard({ allowRegenerate }: { allowRegenerate: boolean }) {
  const [code, setCode] = useState<string | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    let alive = true;
    ensureRecoveryCode()
      .then((c) => alive && setCode(c))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  // Mientras se ve: sin capturas, y se vuelve a tapar al minuto o al salir de la app (0.72).
  const visible = shown && !!code;
  useSecureScreen('codigo-recuperacion', visible);
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => setShown(false), HIDE_AFTER_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') setShown(false);
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [visible]);

  const regenerate = () =>
    alertSheet(
      'Cambiar el código',
      'El código anterior dejará de servir para recuperar el hogar y para abrir las copias de seguridad ya hechas. Haz una copia nueva después.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Cambiar',
          style: 'destructive',
          onPress: async () => {
            setCode(await newRecoveryCode());
            setShown(true);
            syncNow().catch(() => undefined);
          },
        },
      ],
    );

  return (
    <Card style={{ gap: spacing.md }}>
      <FieldLabel>Código de recuperación</FieldLabel>
      <Text style={styles.help}>
        Guárdalo fuera del móvil (en tu gestor de contraseñas o en papel). Sirve para recuperar el
        hogar si cambias o pierdes el móvil y para abrir tus copias de seguridad. Mientras se ve, la
        pantalla no admite capturas.
      </Text>
      {shown && code ? (
        <Text selectable style={styles.code} accessibilityLabel="Código de recuperación">
          {formatRecoveryCode(code)}
        </Text>
      ) : (
        <Text style={[styles.code, { color: colors.textSecondary }]}>•••• •••• •••• •••• ••••</Text>
      )}
      <View style={styles.row}>
        <Button
          label={shown ? 'Ocultar' : 'Mostrar'}
          variant="secondary"
          style={{ flex: 1 }}
          disabled={!code}
          onPress={() => setShown((s) => !s)}
        />
        <Button
          label="Guardar…"
          variant="secondary"
          style={{ flex: 1 }}
          disabled={!code}
          onPress={() =>
            code &&
            void Share.share({
              message: `Código de recuperación de Hogarín: ${formatRecoveryCode(code)}`,
            })
          }
        />
      </View>
      {allowRegenerate && (
        <Button label="Cambiar el código" variant="secondary" onPress={regenerate} />
      )}
    </Card>
  );
}

const HIDE_AFTER_MS = 60_000;

const styles = StyleSheet.create({
  help: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  code: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 1,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  row: { flexDirection: 'row', gap: spacing.sm },
});
