import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { searchLicenses, type LicenseInventory } from '@/domain/licenses';
import inventory from '@/legal/licencias.json';
import { colors, radius, spacing } from '@/ui/theme';

const inv = inventory as LicenseInventory;

/** Licencias de código abierto (0.91, LC1): las bibliotecas que usa Hogarín y sus avisos. */
export default function Licencias() {
  const [query, setQuery] = useState('');
  const hits = useMemo(() => searchLicenses(inv.packages, query), [query]);
  const empty = inv.packages.length === 0;

  return (
    <FlatList
      data={hits}
      keyExtractor={(p) => `${p.name}@${p.version}`}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <View style={{ gap: spacing.sm, marginBottom: spacing.sm }}>
          <View style={styles.field}>
            <Ionicons name="search" size={20} color={colors.textSecondary} />
            <TextInput
              accessibilityLabel="Buscar biblioteca"
              value={query}
              onChangeText={setQuery}
              placeholder="Buscar biblioteca o licencia"
              placeholderTextColor={colors.textSecondary}
              style={styles.input}
            />
          </View>
          <Text style={styles.help}>
            {empty
              ? 'La lista se genera al compilar la app; esta copia no la tiene.'
              : `${inv.packages.length} bibliotecas. Gracias a quienes las hacen.`}
          </Text>
        </View>
      }
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${item.name}, versión ${item.version}, licencia ${item.license ?? 'sin indicar'}`}
          onPress={() =>
            router.push({
              pathname: '/licencia',
              params: { name: item.name, version: item.version },
            })
          }
          style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>
              {item.name} {item.version}
            </Text>
            <Text style={styles.license}>{item.license ?? 'Sin indicar'}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
  },
  input: { flex: 1, fontSize: 16, color: colors.ink, paddingVertical: spacing.md },
  help: { fontSize: 13, color: colors.textSecondary },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 56,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  name: { fontSize: 15, fontWeight: '600', color: colors.ink },
  license: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
});
