import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { useMascotOn } from '@/db/hooks';
import { searchFaq } from '@/domain/faq';
import { feedbackAvailable } from '@/lib/feedback';
import { Button, Card, EmptyState } from '@/ui/components';
import { AliveMascot } from '@/ui/AliveMascot';
import { colors, radius, spacing } from '@/ui/theme';

/** «Pregúntale a Hogarín» (espec. HU14.11): dudas frecuentes, sin conexión. */
export default function Ayuda() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const mascot = useMascotOn();
  const [query, setQuery] = useState(q ?? '');
  const results = searchFaq(query);
  const [open, setOpen] = useState<string | null>(() => (q ? (results[0]?.id ?? null) : null));

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.head}>
        {mascot && <AliveMascot expression="thinking" size={64} />}
        <Text style={styles.intro}>
          Pregúntame lo que quieras de la app. Si no lo sé, te digo cómo contárselo a quien la hace.
        </Text>
      </View>
      <TextInput
        accessibilityLabel="Tu pregunta"
        value={query}
        onChangeText={setQuery}
        placeholder="Por ejemplo: «¿Por qué me toca a mí?»"
        placeholderTextColor={colors.textSecondary}
        style={styles.input}
        returnKeyType="search"
      />
      {results.length === 0 ? (
        <EmptyState
          mascot={mascot ? 'worried' : null}
          title="Eso no lo sé"
          body="Prueba con otras palabras o cuéntaselo a quien hace la app."
          actions={
            feedbackAvailable
              ? [
                  { label: 'Reportar un error', onPress: () => router.push('/reportar') },
                  { label: 'Enviar una sugerencia', onPress: () => router.push('/sugerencia') },
                ]
              : []
          }
        />
      ) : (
        results.map((f) => {
          const expanded = open === f.id || results.length === 1;
          return (
            <Card key={f.id} style={{ gap: spacing.sm, paddingVertical: spacing.md }}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                onPress={() => setOpen(expanded ? null : f.id)}
                style={{ minHeight: 48, justifyContent: 'center' }}
              >
                <Text style={styles.q}>{f.q}</Text>
              </Pressable>
              {expanded && (
                <>
                  <Text style={styles.a}>{f.a}</Text>
                  {f.action &&
                    ((f.action.route !== '/sugerencia' && f.action.route !== '/reportar') ||
                      feedbackAvailable) && (
                      <Button
                        label={f.action.label}
                        variant="secondary"
                        onPress={() => router.push(f.action!.route as never)}
                      />
                    )}
                </>
              )}
            </Card>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl * 2 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  intro: { flex: 1, fontSize: 15, lineHeight: 21, color: colors.ink },
  input: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    fontSize: 16,
    color: colors.ink,
  },
  q: { fontSize: 16, fontWeight: '700', color: colors.ink },
  a: { fontSize: 15, lineHeight: 22, color: colors.inkMuted },
});
