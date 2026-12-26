import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { useHousehold } from '@/db/hooks';
import { formatRecoveryCode, isValidRecoveryCode } from '@/domain/recovery';
import { pickBackupFile, restoreBackup } from '@/backup/service';
import { useSecureScreen } from '@/lib/secureScreen';
import { recoverHousehold } from '@/sync/manager';
import { syncConfigured } from '@/sync/supabase';
import { ChimneyLoader } from '@/ui/ChimneyLoader';
import { Button, SectionTitle, TextField } from '@/ui/components';
import { ErrorCard } from '@/ui/ErrorCard';
import { colors, spacing } from '@/ui/theme';
import { alertSheet } from '@/ui/confirm';

/**
 * Recuperar el hogar en este móvil (espec. HU1.3): con el código de recuperación desde
 * el servidor o, sin servidor, desde un archivo de copia de seguridad.
 */
export default function Recuperar() {
  const { household } = useHousehold();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = isValidRecoveryCode(code);
  useSecureScreen('recuperar', code.length > 0);

  const finish = () => {
    if (router.canDismiss()) router.dismissAll();
    router.replace('/');
  };

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
      finish();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const confirm = (what: string, work: () => Promise<void>) => {
    if (!household) {
      void run(work);
      return;
    }
    alertSheet(
      'Sustituir este hogar',
      `Este móvil tiene el hogar «${household.name}». Se borrará de este móvil y se pondrá ${what}.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Continuar', style: 'destructive', onPress: () => void run(work) },
      ],
    );
  };

  const fromServer = () => confirm('el recuperado', () => recoverHousehold(code));

  const fromFile = async () => {
    setError(null);
    const file = await pickBackupFile().catch((e: unknown) => {
      setError(e instanceof Error ? e.message : String(e));
      return null;
    });
    if (!file) return;
    confirm('el de la copia', async () => {
      const result = await restoreBackup(file, code);
      if (result === 'server') {
        alertSheet(
          'Recuperado del servidor',
          'Tu hogar seguía en el servidor con este código, así que se ha recuperado de allí, con los últimos cambios.',
        );
      } else if (result === 'file-relinked') {
        alertSheet(
          'Copia restaurada y hogar conectado',
          'El servidor ya no tenía tu hogar, así que se ha vuelto a crear con lo de la copia. Las demás personas aparecen sin móvil: mándales una invitación de «Nuevo móvil» desde Hogar › Personas para que vuelvan a ser ellas.',
        );
      } else if (result === 'file-unlinked') {
        alertSheet(
          'Copia restaurada: falta una invitación',
          'Tu hogar sigue en el servidor, pero este código ya no vale. Pide a alguien del hogar una invitación de «Nuevo móvil» (Hogar › Personas). Al unirte, lo que solo tenga la copia se añadirá al hogar.',
        );
      } else if (result === 'file-pending') {
        alertSheet(
          'Copia restaurada',
          'No se ha podido hablar con el servidor. Cuando haya conexión, Hogarín volverá a conectar el hogar solo.',
        );
      }
    });
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.body}>
        Escribe el código de recuperación que guardaste. Son 20 letras y números; da igual
        mayúsculas, minúsculas o guiones.
      </Text>
      <TextField
        label="Código de recuperación"
        value={code}
        onChangeText={setCode}
        placeholder="ABCD EFGH JKMN PQRS TWXY"
      />
      {code.length > 0 && (
        <Text style={[styles.help, !valid && { color: colors.danger }]}>
          {valid ? formatRecoveryCode(code) : 'Al código le faltan o le sobran caracteres.'}
        </Text>
      )}

      {error && <ErrorCard error={error} />}

      {busy ? (
        <ChimneyLoader label="Recuperando tus datos" showLabel />
      ) : (
        <>
          {syncConfigured && (
            <>
              <SectionTitle>Desde el servidor</SectionTitle>
              <Text style={styles.help}>
                Recupera el hogar compartido tal como está ahora. El móvil anterior deja de tener
                acceso.
              </Text>
              <Button label="Recuperar mi hogar" onPress={fromServer} disabled={!valid} />
            </>
          )}
          <SectionTitle>Desde una copia de seguridad</SectionTitle>
          <Text style={styles.help}>
            Elige el archivo de copia (hogarin-….json). Se descifra con el mismo código y se ponen
            los datos tal como estaban al hacerla.
            {syncConfigured
              ? ' Si compartes hogar, mejor recupéralo desde el servidor: la copia puede estar desfasada.'
              : ''}
          </Text>
          <Button
            label="Elegir el archivo de copia"
            variant={syncConfigured ? 'secondary' : 'primary'}
            onPress={() => void fromFile()}
            disabled={!valid}
          />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 60 },
  body: { fontSize: 14, lineHeight: 20, color: colors.ink },
  help: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
});
