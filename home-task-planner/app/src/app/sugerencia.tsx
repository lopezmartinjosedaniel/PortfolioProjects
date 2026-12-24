import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { useHousehold, useMascotOn } from '@/db/hooks';
import { FEEDBACK_KINDS, MAX_FEEDBACK, type FeedbackKind } from '@/domain/feedback';
import { currentTechInfo, feedbackAvailable, sendFeedback } from '@/lib/feedback';
import { Button, Card, Chip, EmptyState, FieldLabel, TextField } from '@/ui/components';
import { colors, radius, spacing } from '@/ui/theme';

/**
 * Buzón de sugerencias (espec. HU14.9): se guarda en el servidor y le llega por correo a quien
 * hace la app. No lleva nombres, tareas ni datos del hogar; los datos técnicos, solo si se marcan.
 */
export default function Sugerencia() {
  const { household } = useHousehold();
  const mascot = useMascotOn();
  const [kind, setKind] = useState<FeedbackKind>('idea');
  const [body, setBody] = useState('');
  const [contact, setContact] = useState('');
  const [withTech, setWithTech] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<'sent' | 'queued' | null>(null);
  const [tech] = useState(() => (feedbackAvailable ? currentTechInfo() : null));

  if (!feedbackAvailable) {
    return (
      <View style={styles.content}>
        <EmptyState
          mascot={mascot ? 'worried' : null}
          title="Sin servidor"
          body="Esta versión de la app no tiene servidor configurado, así que no puede enviar sugerencias."
        />
      </View>
    );
  }
  if (done) {
    return (
      <View style={styles.content}>
        <EmptyState
          mascot={mascot ? 'celebrate' : null}
          title="¡Gracias!"
          body={
            done === 'sent'
              ? 'Tu sugerencia ya ha llegado. Cada una se lee.'
              : 'Ahora no hay conexión: se enviará sola en cuanto la haya.'
          }
          actions={[{ label: 'Volver', onPress: () => router.back() }]}
        />
      </View>
    );
  }

  const send = async () => {
    if (!household) return;
    setBusy(true);
    setError(null);
    const result = await sendFeedback({
      householdId: household.id,
      kind,
      body,
      contact,
      withTech,
    });
    setBusy(false);
    if (typeof result === 'object') setError(result.error);
    else setDone(result);
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.help}>
        ¿Echas algo en falta o algo no va bien? Cuéntalo: le llega a quien hace Hogarín.
      </Text>
      <View style={{ gap: spacing.sm }}>
        <FieldLabel>¿De qué se trata?</FieldLabel>
        <View style={styles.chips}>
          {FEEDBACK_KINDS.map((k) => (
            <Chip
              key={k.value}
              label={k.label}
              selected={kind === k.value}
              onPress={() => setKind(k.value)}
            />
          ))}
        </View>
      </View>
      <View style={{ gap: spacing.sm }}>
        <FieldLabel>Tu mensaje</FieldLabel>
        <TextInput
          accessibilityLabel="Tu mensaje"
          value={body}
          onChangeText={setBody}
          multiline
          maxLength={MAX_FEEDBACK}
          placeholder={
            kind === 'fallo'
              ? 'Qué hacías, qué esperabas y qué ha pasado.'
              : 'Escribe lo que quieras.'
          }
          placeholderTextColor={colors.textSecondary}
          style={styles.area}
          textAlignVertical="top"
        />
        <Text style={styles.counter}>
          {body.length} / {MAX_FEEDBACK}
        </Text>
      </View>
      <TextField
        label="Correo para responderte (opcional)"
        value={contact}
        onChangeText={setContact}
        placeholder="Si quieres respuesta"
      />
      <Card style={{ gap: spacing.sm }}>
        <View style={styles.row}>
          <View style={{ flex: 1, gap: 2 }}>
            <FieldLabel>Adjuntar datos técnicos</FieldLabel>
            <Text style={styles.small}>
              Ayudan con los fallos. Sin nombres, tareas ni datos del hogar.
            </Text>
          </View>
          <Switch
            accessibilityLabel="Adjuntar datos técnicos"
            value={withTech}
            onValueChange={setWithTech}
            trackColor={{ true: colors.primary, false: colors.border }}
            thumbColor={colors.surface}
          />
        </View>
        {withTech && tech && (
          <Text style={styles.mono} selectable>
            {Object.entries(tech)
              .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join('\n  ') || '—' : String(v)}`)
              .join('\n')}
          </Text>
        )}
      </Card>
      <Text style={styles.small}>
        Tu sugerencia (y el contacto y los datos técnicos, si los pones) solo se usan para mejorar
        Hogarín y se borran a los 12 meses. Para borrarla antes: Ajustes › Privacidad y tus datos ›
        Borrar mis datos, o pídelo en otra sugerencia.
      </Text>
      {error && <Text style={styles.error}>{error}</Text>}
      <Button
        label={busy ? 'Enviando…' : 'Enviar'}
        disabled={busy || body.trim().length === 0}
        onPress={() => void send()}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl * 2 },
  help: { fontSize: 15, lineHeight: 22, color: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  area: {
    minHeight: 140,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    padding: spacing.md,
    fontSize: 16,
    color: colors.ink,
  },
  counter: { fontSize: 12, color: colors.textSecondary, alignSelf: 'flex-end' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  small: { fontSize: 13, color: colors.textSecondary },
  mono: { fontSize: 12, color: colors.inkMuted, fontFamily: 'monospace' },
  error: { fontSize: 14, color: colors.dangerText },
});
