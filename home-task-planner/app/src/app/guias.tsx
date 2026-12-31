import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { useMascotOn } from '@/db/hooks';
import { GUIDE_GROUPS, searchGuides, type TaskGuide } from '@/domain/taskGuides';
import { EmptyState } from '@/ui/components';
import { GuideSheet } from '@/ui/GuideSheet';
import { colors, radius, spacing } from '@/ui/theme';

/**
 * «Cómo se hace» (0.105, lienzo de UX 45.2: TG6 C, TG8 A): todas las guías de tareas, por grupo y
 * con buscador, para consultarlas cuando se quiera. Se abre desde Casa y desde Ayuda; Buscar
 * también las encuentra (TG7 A) y abre aquí la que se toque.
 */
export default function Guias() {
  const { open } = useLocalSearchParams<{ open?: string }>();
  const mascot = useMascotOn();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<TaskGuide | null>(
    () => (open && searchGuides('').find((g) => g.id === open)) || null,
  );
  const found = searchGuides(query);

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.intro}>
        Guías cortas para cuando haces una tarea por primera vez: qué necesitas, los pasos y un
        vídeo.
      </Text>
      <View style={styles.field}>
        <Ionicons name="search" size={20} color={colors.textSecondary} />
        <TextInput
          accessibilityLabel="Buscar una guía"
          value={query}
          onChangeText={setQuery}
          placeholder="Fregar, lavadora, plancha…"
          placeholderTextColor={colors.textSecondary}
          returnKeyType="search"
          style={styles.input}
        />
        {query.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Borrar la búsqueda"
            onPress={() => setQuery('')}
            hitSlop={8}
          >
            <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
          </Pressable>
        )}
      </View>
      {found.length === 0 ? (
        <EmptyState
          mascot={mascot ? 'thinking' : null}
          title="No hay guía para eso"
          body={`Ninguna guía habla de «${query.trim()}». Puedes pedirla en Ajustes › Enviar una sugerencia.`}
        />
      ) : (
        GUIDE_GROUPS.filter((group) => found.some((g) => g.group === group)).map((group) => (
          <View key={group} style={{ gap: spacing.xs }}>
            <Text accessibilityRole="header" style={styles.group}>
              {group.toUpperCase()}
            </Text>
            <View style={styles.card}>
              {found
                .filter((g) => g.group === group)
                .map((g, i) => (
                  <Pressable
                    key={g.id}
                    accessibilityRole="button"
                    accessibilityLabel={g.title}
                    onPress={() => setSelected(g)}
                    style={({ pressed }) => [
                      styles.row,
                      i > 0 && styles.rowBorder,
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Text style={styles.rowText}>
                      {g.title.replace(/^Cómo /, '').replace(/^./, (c) => c.toUpperCase())}
                    </Text>
                    <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
                  </Pressable>
                ))}
            </View>
          </View>
        ))
      )}
      {selected && <GuideSheet visible guide={selected} onClose={() => setSelected(null)} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl * 2 },
  intro: { fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
  },
  input: { flex: 1, fontSize: 16, paddingVertical: spacing.sm + 2, color: colors.ink },
  group: { fontSize: 12, fontWeight: '800', letterSpacing: 0.6, color: colors.textSecondary },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, paddingHorizontal: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingVertical: spacing.sm,
  },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  rowText: { flex: 1, fontSize: 16, color: colors.ink },
});
