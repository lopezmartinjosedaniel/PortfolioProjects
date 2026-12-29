import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useHousehold, useMascotOn } from '@/db/hooks';
import {
  BUG_FIELD_MAX,
  BUG_PLATFORMS,
  BUG_RESULTS,
  BUG_TITLE_MAX,
  buildBugReport,
  bugProblem,
  deviceLine,
  lastPlace,
  placeOptions,
  type BugPlatform,
  type BugResult,
} from '@/domain/bugReport';
import { deviceBasics, feedbackAvailable, sendFeedback } from '@/lib/feedback';
import { screenTrail } from '@/lib/screenTrail';
import { Toggle } from '@/ui/Toggle';
import { Button, Card, Chip, EmptyState, FieldLabel, TextField } from '@/ui/components';
import { colors, spacing } from '@/ui/theme';

const OTHER_PLACE = 'Otra…';

/**
 * Reportar un error (0.100, lienzo de UX 35, RE1–RE5). Solo «¿Qué falla?» es obligatorio; el
 * resto se elige con chips o en una línea, y «Dónde» y el dispositivo vienen puestos. Se envía
 * por el buzón de sugerencias (tipo «fallo») con los campos aparte (`feedback.report`).
 */
export default function Reportar() {
  const { household } = useHousehold();
  const mascot = useMascotOn();
  const [basics] = useState(() => deviceBasics());
  const [from] = useState(() => lastPlace(screenTrail()));
  const [what, setWhat] = useState('');
  const [where, setWhere] = useState<string | null>(from);
  const [otherPlace, setOtherPlace] = useState('');
  const [doing, setDoing] = useState('');
  const [expected, setExpected] = useState('');
  const [result, setResult] = useState<BugResult | null>(null);
  const [resultText, setResultText] = useState('');
  const [platform, setPlatform] = useState<BugPlatform>(
    basics.platform === 'ios' ? 'ios' : basics.platform === 'android' ? 'android' : 'otro',
  );
  const [contact, setContact] = useState('');
  const [withTech, setWithTech] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<'sent' | 'queued' | null>(null);

  if (!feedbackAvailable) {
    return (
      <View style={styles.content}>
        <EmptyState
          mascot={mascot ? 'worried' : null}
          title="Sin servidor"
          body="Esta versión de la app no tiene servidor configurado, así que no puede enviar reportes."
        />
      </View>
    );
  }
  if (done) {
    return (
      <View style={styles.content}>
        <EmptyState
          mascot={mascot ? 'celebrate' : null}
          title="¡Gracias por avisar!"
          body={
            done === 'sent'
              ? 'Ya ha llegado a quien hace Hogarín. Con lo que has contado será más fácil arreglarlo.'
              : 'Ahora no hay conexión: se enviará solo en cuanto la haya.'
          }
          actions={[{ label: 'Volver', onPress: () => router.back() }]}
        />
      </View>
    );
  }

  const place = where === OTHER_PLACE ? otherPlace : where;
  const device = { platform, os: basics.os, model: basics.model };

  const send = async () => {
    if (!household) return;
    const built = buildBugReport({
      what,
      where: place,
      doing,
      expected,
      result,
      resultText,
      ...device,
      app: basics.app,
    });
    const problem = bugProblem({ what });
    if (problem || !built) {
      setError(problem ?? 'Cuenta qué falla.');
      return;
    }
    setBusy(true);
    setError(null);
    const sent = await sendFeedback({
      householdId: household.id,
      kind: 'fallo',
      body: built.body,
      contact,
      withTech,
      report: built.report,
    });
    setBusy(false);
    if (typeof sent === 'object') setError(sent.error);
    else setDone(sent);
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.help}>
        Solo hace falta lo primero. Lo demás ayuda a arreglarlo antes.
      </Text>
      <TextField
        label="¿Qué falla?"
        value={what}
        onChangeText={(v) => {
          setWhat(v);
          setError(null);
        }}
        placeholder="Por ejemplo: al marcar «Fregar» no se tacha"
        maxLength={BUG_TITLE_MAX}
      />
      <View style={{ gap: spacing.sm }}>
        <FieldLabel>¿Dónde? (opcional)</FieldLabel>
        <View style={styles.chips}>
          {[...placeOptions(from), OTHER_PLACE].map((p) => (
            <Chip
              key={p}
              label={p}
              selected={where === p}
              onPress={() => setWhere(where === p ? null : p)}
            />
          ))}
        </View>
        {where === OTHER_PLACE && (
          <TextField
            label="Qué pantalla"
            value={otherPlace}
            onChangeText={setOtherPlace}
            placeholder="Por ejemplo: Gastos del hogar"
            maxLength={60}
          />
        )}
      </View>
      <TextField
        label="¿Qué estabas haciendo? (opcional)"
        value={doing}
        onChangeText={setDoing}
        placeholder="Por ejemplo: marcar la tarea desde la lista"
        maxLength={BUG_FIELD_MAX}
      />
      <TextField
        label="¿Qué esperabas que pasara? (opcional)"
        value={expected}
        onChangeText={setExpected}
        placeholder="Por ejemplo: que saliera como hecha"
        maxLength={BUG_FIELD_MAX}
      />
      <View style={{ gap: spacing.sm }}>
        <FieldLabel>¿Qué ha hecho la app? (opcional)</FieldLabel>
        <View style={styles.chips}>
          {BUG_RESULTS.map((r) => (
            <Chip
              key={r.value}
              label={r.label}
              selected={result === r.value}
              onPress={() => setResult(result === r.value ? null : r.value)}
            />
          ))}
        </View>
        {result !== null && (
          <TextField
            label={result === 'mensaje' ? 'Qué decía el mensaje' : 'Algún detalle más'}
            value={resultText}
            onChangeText={setResultText}
            maxLength={BUG_FIELD_MAX}
          />
        )}
      </View>
      <View style={{ gap: spacing.sm }}>
        <FieldLabel>Dispositivo</FieldLabel>
        <View style={styles.chips}>
          {BUG_PLATFORMS.map((p) => (
            <Chip
              key={p.value}
              label={
                p.value === platform && p.value === basics.platform
                  ? deviceLine({ ...device, platform: p.value })
                  : p.label
              }
              selected={platform === p.value}
              onPress={() => setPlatform(p.value)}
            />
          ))}
        </View>
      </View>
      <Card style={{ gap: spacing.sm }}>
        <Text style={styles.small}>
          Se adjunta siempre: Hogarín {basics.app}, {deviceLine(device) || 'dispositivo'} y la
          pantalla elegida.
        </Text>
        <View style={styles.row}>
          <View style={{ flex: 1, gap: 2 }}>
            <FieldLabel>Últimos errores y pantallas</FieldLabel>
            <Text style={styles.small}>Sin nombres, tareas ni notas. Ayudan mucho.</Text>
          </View>
          <Toggle
            accessibilityLabel="Adjuntar últimos errores y pantallas"
            value={withTech}
            onValueChange={setWithTech}
          />
        </View>
      </Card>
      <TextField
        label="Correo para responderte (opcional)"
        value={contact}
        onChangeText={setContact}
        placeholder="Si quieres saber cuándo está arreglado"
      />
      <Text style={styles.small}>
        Le llega a quien hace Hogarín y se borra a los 12 meses. Para borrarlo antes: Ajustes ›
        Privacidad y tus datos › Borrar mis datos.
      </Text>
      {error && <Text style={styles.error}>{error}</Text>}
      <Button
        label={busy ? 'Enviando…' : 'Enviar'}
        disabled={busy || what.trim().length === 0}
        onPress={() => void send()}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl * 2 },
  help: { fontSize: 15, lineHeight: 22, color: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  small: { fontSize: 13, color: colors.textSecondary },
  error: { fontSize: 14, color: colors.dangerText },
});
