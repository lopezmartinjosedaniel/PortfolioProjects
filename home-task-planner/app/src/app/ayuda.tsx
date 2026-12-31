import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { db } from '@/db/client';
import { useMascotOn } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import { searchFaq } from '@/domain/faq';
import { feedbackAvailable } from '@/lib/feedback';
import { Button, Card, EmptyState } from '@/ui/components';
import { AliveMascot } from '@/ui/AliveMascot';
import { FIRST_STEPS_KEY } from '@/ui/FirstStepsCard';
import { resetTips } from '@/ui/useTip';
import { colors, radius, spacing } from '@/ui/theme';

/**
 * «Pregúntale a Hogarín» (espec. HU14.11): dudas frecuentes, sin conexión. Desde 0.103 (lienzo
 * de UX 42, UA3 A) también el tutorial, los consejos, reportar y sugerencias, antes en Ajustes.
 */
export default function Ayuda() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const mascot = useMascotOn();
  const [query, setQuery] = useState(q ?? '');
  const results = searchFaq(query);
  const [open, setOpen] = useState<string | null>(() => (q ? (results[0]?.id ?? null) : null));
  const [tipsReset, setTipsReset] = useState(false);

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
      <Text accessibilityRole="header" style={styles.section}>
        Más ayuda
      </Text>
      <Card style={{ gap: spacing.sm }}>
        <Button
          label="Cómo se hace cada tarea"
          variant="secondary"
          onPress={() => router.push('/guias')}
        />
        <Button
          label="Ver el tutorial"
          variant="secondary"
          onPress={() => router.navigate({ pathname: '/', params: { tour: 'otra' } })}
        />
        <Button
          label="Ver «Primeros pasos» en Hoy"
          variant="secondary"
          onPress={() => {
            setLocal(db, FIRST_STEPS_KEY, 'nuevo');
            router.navigate('/');
          }}
        />
        <Button
          label="Volver a ver los consejos"
          variant="secondary"
          onPress={() => {
            resetTips();
            setTipsReset(true);
          }}
          disabled={tipsReset}
        />
        {tipsReset && (
          <Text style={styles.done}>Hecho: Hogarín volverá a explicar cada pantalla.</Text>
        )}
        <Button label="Reportar un error" onPress={() => router.push('/reportar')} />
        <Button
          label="Enviar una sugerencia"
          variant="secondary"
          onPress={() => router.push('/sugerencia')}
        />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: 13, fontWeight: '800', color: colors.textSecondary, marginTop: spacing.md },
  done: { fontSize: 13, color: colors.textSecondary },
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
