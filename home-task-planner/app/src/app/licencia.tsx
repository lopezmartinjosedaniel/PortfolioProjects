import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { licenseText, type LicenseInventory } from '@/domain/licenses';
import inventory from '@/legal/licencias.json';
import { colors, radius, spacing } from '@/ui/theme';

const inv = inventory as LicenseInventory;

/** El texto de la licencia de una biblioteca (0.91, LC1). */
export default function Licencia() {
  const { name, version } = useLocalSearchParams<{ name: string; version: string }>();
  const pkg = inv.packages.find((p) => p.name === name && p.version === version);
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: name ?? 'Licencia' }} />
      {pkg ? (
        <>
          <Text style={styles.meta}>
            Versión {pkg.version} · Licencia {pkg.license ?? 'sin indicar'}
          </Text>
          <Text selectable style={styles.text}>
            {licenseText(inv, pkg)}
          </Text>
        </>
      ) : (
        <Text style={styles.meta}>No está en la lista de esta versión.</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  meta: { fontSize: 14, color: colors.textSecondary },
  text: {
    fontFamily: 'monospace',
    fontSize: 12,
    lineHeight: 18,
    color: colors.ink,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
  },
});
