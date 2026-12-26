import { router } from 'expo-router';
import { useEffect } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

import { useMascotOn } from '@/db/hooks';
import { openDownloadPage } from '@/lib/appUpdate';
import { hapticError } from '@/lib/haptics';
import { explainError } from '@/sync/errors';

import { AliveMascot } from './AliveMascot';
import { Button, Card } from './components';
import { SHAKE, useOnce } from './motion';
import { colors, spacing } from './theme';

/**
 * Error explicado: qué ha pasado, qué hacer y el detalle técnico si aporta. Desde la 0.76 (lienzo
 * 14.2), al salir se agita, el móvil vibra con el efecto de error y Hogarín sale preocupado.
 */
export function ErrorCard({
  error,
  onRetry,
  retryLabel = 'Reintentar',
}: {
  error: unknown;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  const e = explainError(error);
  const mascot = useMascotOn();
  const shake = useOnce(450, e.title + (e.detail ?? ''));
  useEffect(() => {
    hapticError();
  }, [e.title, e.detail]);
  return (
    <Animated.View style={{ transform: [{ translateX: shake.interpolate(SHAKE) }] }}>
      <Card style={styles.card}>
        <View style={styles.head}>
          {mascot && <AliveMascot expression="worried" size={40} />}
          <Text accessibilityRole="alert" style={styles.title}>
            {e.title}
          </Text>
        </View>
        <Text style={styles.help}>{e.help}</Text>
        {e.detail && <Text style={styles.detail}>Detalle: {e.detail}</Text>}
        {e.action === 'recover' && (
          <Button label="Recuperar con el código" onPress={() => router.push('/recuperar')} />
        )}
        {e.action === 'update' && (
          <Button label="Abrir la página de descarga" onPress={() => void openDownloadPage()} />
        )}
        {e.action === 'retry' && onRetry && (
          <Button label={retryLabel} variant="secondary" onPress={onRetry} />
        )}
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm, borderLeftWidth: 5, borderLeftColor: colors.urgencyHigh },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.dangerText },
  help: { fontSize: 13, lineHeight: 19, color: colors.ink },
  detail: { fontSize: 12, color: colors.textSecondary },
});
