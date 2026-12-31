import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { isOwner } from '@/db/admin';
import { setSeenHidden } from '@/db/habitsRepo';
import { db } from '@/db/client';
import { useHousehold, useLocalSetting, useMe } from '@/db/hooks';
import { LOCK_SCREEN_KEY, lockLevelLabel, parseLockLevel } from '@/domain/lockScreen';
import { PRIVACY_INFO, PRIVACY_INTRO } from '@/domain/privacyInfo';
import { householdOnServer } from '@/lib/privacy';
import { setUsageConsent, USAGE_CONSENT_KEY } from '@/lib/usage';
import { Toggle } from '@/ui/Toggle';
import { showSheet } from '@/ui/confirm';
import { EraseSheet, type EraseMode } from '@/ui/EraseSheet';
import { ListGroup, ListRow } from '@/ui/ListGroup';
import { colors, radius, spacing } from '@/ui/theme';

/**
 * Privacidad y tus datos (0.66, aprobada en el lienzo): qué se guarda y dónde, en lenguaje
 * claro, y los derechos: exportar, borrar mis datos y borrar el hogar (solo quien lo creó).
 */
export default function Privacidad() {
  const lockLevel = parseLockLevel(useLocalSetting(LOCK_SCREEN_KEY));
  const { household } = useHousehold();
  const me = useMe();
  const [erase, setErase] = useState<EraseMode | null>(null);
  const usageOn = useLocalSetting(USAGE_CONSENT_KEY) === 'si';
  // 0.105 (lienzo de UX 48.1, DU3): también se abre desde el alta, antes de tener hogar; entonces
  // enseña qué se guarda y el permiso de datos de uso, sin lo que necesita un hogar.
  const ready = !!household && !!me;
  const owner = ready && isOwner(db);
  const shared = ready && householdOnServer();
  const toExport = () => {
    setErase(null);
    router.push('/exportar');
  };

  return (
    <View style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.intro}>
          <Text style={styles.introText}>{PRIVACY_INTRO}</Text>
        </View>
        <ListGroup title="Qué se guarda y dónde">
          {PRIVACY_INFO.map((i) => (
            <ListRow
              key={i.label}
              label={i.label}
              value={i.value}
              onPress={() => showSheet(i.label, i.detail)}
            />
          ))}
        </ListGroup>
        <ListGroup title="Ayudar a mejorar Hogarín">
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Enviar datos de uso anónimos</Text>
            <Toggle
              accessibilityLabel="Enviar datos de uso anónimos"
              value={usageOn}
              onValueChange={(on) => setUsageConsent(db, on)}
            />
          </View>
        </ListGroup>
        <Text style={styles.help}>
          Pantallas que abres, acciones (como marcar una tarea), versión, tema y errores técnicos,
          con un identificador aleatorio que cambia cada 90 días. Nunca nombres, títulos, notas,
          gastos ni tu cuenta. Se borra a los 90 días. Al quitarlo, se borra lo pendiente de enviar.
          Para frenar abusos, el servidor solo cuenta cuántos envía cada cuenta al día, sin saber
          cuáles; ese contador se borra al día siguiente.
        </Text>
        {ready && (
          <ListGroup title="En este móvil">
            <ListRow
              label="Avisos con la pantalla bloqueada"
              value={lockLevelLabel(lockLevel)}
              onPress={() => router.push('/ajustes')}
            />
          </ListGroup>
        )}
        {shared && me && (
          <ListGroup title="Tu conexión">
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchLabel}>Enseñar cuándo me conecté</Text>
                <Text style={styles.help}>
                  Solo el día, no la hora, para que la casa sepa si ves lo último. Si lo ocultas,
                  tampoco verás el de los demás.
                </Text>
              </View>
              <Toggle
                accessibilityLabel="Enseñar cuándo me conecté"
                value={me.seenHidden !== true}
                onValueChange={(on) => setSeenHidden(db, me.id, !on, new Date())}
              />
            </View>
          </ListGroup>
        )}
        {ready && (
          <ListGroup title="Tus derechos">
            <ListRow label="Exportar mis datos" onPress={() => router.push('/exportar')} />
            <ListRow
              label={shared ? 'Borrar mis datos y salir' : 'Borrar mis datos'}
              danger
              onPress={() => setErase('me')}
            />
            {shared && (
              <ListRow
                label="Borrar el hogar entero"
                value={owner ? undefined : 'solo quien lo creó'}
                danger={owner}
                onPress={() =>
                  owner
                    ? setErase('household')
                    : showSheet(
                        'Borrar el hogar entero',
                        'Solo lo puede borrar quien lo creó. Tú puedes borrar tus datos y salir.',
                      )
                }
              />
            )}
          </ListGroup>
        )}
        <Text style={styles.help}>
          También puedes corregir tus datos en cualquier momento (tu nombre, en Hogar) y pedir que
          no se usen para nada más. Lo que borras desaparece del servidor a los 90 días; las
          sugerencias, a los 12 meses. Los mensajes del hogar (si el hogar los enciende) solo los ve
          el hogar, con vuestros nombres de Hogarín y sin teléfonos; se borran solos al plazo que
          elige quien administra (90 días si no elige) y al borrar tus datos se borran los tuyos. Un
          hogar al que ningún móvil se conecta en 12 meses se borra entero del servidor; si vuelves,
          se crea de nuevo con lo que guarda tu móvil.
        </Text>
      </ScrollView>
      {household && (
        <EraseSheet
          mode={erase}
          householdName={household.name}
          onClose={() => setErase(null)}
          onExport={toExport}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 60, gap: spacing.md },
  intro: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg },
  introText: { fontSize: 14, lineHeight: 21, color: colors.ink },
  help: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  switchRow: {
    minHeight: 48,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
  },
  switchLabel: { flex: 1, fontSize: 15, color: colors.ink },
});
