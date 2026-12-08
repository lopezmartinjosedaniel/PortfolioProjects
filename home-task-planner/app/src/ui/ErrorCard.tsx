import { router } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { openDownloadPage } from '@/lib/appUpdate';
import { explainError } from '@/sync/errors';

import { Button, Card } from './components';
import { colors, spacing } from './theme';

/** Error explicado: qué ha pasado, qué hacer y el detalle técnico si aporta. */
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
  return (
    <Card style={styles.card}>
      <Text accessibilityRole="alert" style={styles.title}>
        {e.title}
      </Text>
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
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm, borderLeftWidth: 5, borderLeftColor: colors.urgencyHigh },
  title: { fontSize: 15, fontWeight: '700', color: colors.dangerText },
  help: { fontSize: 13, lineHeight: 19, color: colors.ink },
  detail: { fontSize: 12, color: colors.textSecondary },
});
