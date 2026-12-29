import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { deleteWholeHousehold, forgetMe, householdOnServer } from '@/lib/privacy';

import { BottomSheet } from './BottomSheet';
import { Button } from './components';
import { colors, fonts, radius, spacing, heading } from './theme';

export type EraseMode = 'me' | 'household';

/** Palabra que hay que escribir para confirmar (sin distinguir mayúsculas ni espacios de más). */
export function eraseConfirmed(typed: string, expected: string): boolean {
  return typed.trim().toLocaleUpperCase('es') === expected.trim().toLocaleUpperCase('es');
}

/**
 * Hoja de «Borrar mis datos y salir» y «Borrar el hogar entero» (0.66, aprobada en el lienzo):
 * explica qué pasa, recuerda exportar antes y pide escribir BORRAR (o el nombre del hogar).
 */
export function EraseSheet({
  mode,
  householdName,
  onClose,
  onExport,
}: {
  mode: EraseMode | null;
  householdName: string;
  onClose: () => void;
  onExport: () => void;
}) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shared = householdOnServer();
  const expected = mode === 'household' ? householdName : 'BORRAR';
  const close = () => {
    if (busy) return;
    setTyped('');
    setError(null);
    onClose();
  };
  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      await (mode === 'household' ? deleteWholeHousehold() : forgetMe());
      setBusy(false);
      setTyped('');
      onClose();
      router.replace('/bienvenida');
    } catch {
      setBusy(false);
      setError('No se ha podido borrar en el servidor. Comprueba la conexión y vuelve a probar.');
    }
  };

  const points =
    mode === 'household'
      ? [
          'Se borra el hogar del servidor: tareas, historial, rutinas, gastos y personas.',
          'Las demás personas dejan de compartirlo; lo que tengan en su móvil se queda solo allí.',
          'En este móvil, Hogarín vuelve a empezar de cero.',
        ]
      : shared
        ? [
            `Sales de «${householdName}»; tu nombre se borra y lo que hiciste cuenta como «Persona que se fue».`,
            'Se borran tus ausencias, avisos, sugerencias y tu sesión.',
            'En este móvil, Hogarín vuelve a empezar de cero.',
            'Si eres la última persona con móvil, se borra el hogar entero.',
          ]
        : [
            'Este hogar solo está en este móvil: no hay nada en el servidor.',
            'Se borra todo lo de Hogarín en este móvil y vuelve a empezar de cero.',
          ];

  return (
    <BottomSheet visible={mode !== null} onClose={close}>
      <Text style={styles.kicker} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        {mode === 'household' ? 'Borrar el hogar entero' : 'Borrar mis datos'}
      </Text>
      <Text accessibilityRole="header" style={styles.title}>
        {mode === 'household'
          ? `¿Borrar «${householdName}» para todo el hogar?`
          : shared
            ? `¿Salir de «${householdName}» y borrar tus datos?`
            : '¿Borrar tus datos de este móvil?'}
      </Text>
      <View style={{ gap: spacing.xs }}>
        {points.map((p) => (
          <Text key={p} style={styles.point}>
            {'•  '}
            {p}
          </Text>
        ))}
      </View>
      <Text style={styles.help}>
        Antes puedes{' '}
        <Text style={styles.link} accessibilityRole="link" onPress={onExport}>
          exportar tus datos
        </Text>
        . No se puede deshacer.
      </Text>
      <Text style={styles.help}>
        {mode === 'household'
          ? 'Escribe el nombre del hogar para confirmar'
          : 'Escribe BORRAR para confirmar'}
      </Text>
      <TextInput
        value={typed}
        onChangeText={setTyped}
        autoCapitalize={mode === 'household' ? 'sentences' : 'characters'}
        autoCorrect={false}
        maxLength={80}
        accessibilityLabel={mode === 'household' ? 'Nombre del hogar' : 'Escribe BORRAR'}
        placeholder={expected}
        placeholderTextColor={colors.textSecondary}
        style={styles.input}
      />
      {error && <Text style={styles.error}>{error}</Text>}
      <Button
        label={busy ? 'Borrando…' : mode === 'household' ? 'Borrar el hogar' : 'Borrar mis datos'}
        variant="danger"
        disabled={busy || !eraseConfirmed(typed, expected)}
        onPress={() => void run()}
      />
      <Button label="Cancelar" variant="secondary" disabled={busy} onPress={close} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.danger,
  },
  title: {
    fontSize: heading(22),
    lineHeight: heading(27),
    fontFamily: fonts.heading,
    color: colors.ink,
  },
  point: { fontSize: 14, lineHeight: 21, color: colors.ink },
  help: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  link: { fontWeight: '700', color: colors.primary },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: colors.background,
  },
  error: { fontSize: 13, lineHeight: 19, color: colors.dangerText },
});
