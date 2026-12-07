import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState, Linking, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { db } from '@/db/client';
import { setDefaultReminder } from '@/db/habitsRepo';
import { useHousehold, useMe } from '@/db/hooks';
import { formatTime } from '@/domain/time';
import { scheduledReminderCount, sendTestReminder } from '@/notifications/schedule';
import {
  ensureNotificationPermission,
  getExactAlarmPermission,
  getNotificationPermission,
  requestExactAlarmPermission,
  type PermissionState,
} from '@/notifications/setup';
import { Button, Card, FieldLabel, SectionTitle } from '@/ui/components';
import { pickTime } from '@/ui/pickTime';
import { colors, spacing } from '@/ui/theme';

type Status = { permission: PermissionState; exact: boolean; scheduled: number };

function useNotificationStatus() {
  const [status, setStatus] = useState<Status | null>(null);
  const refresh = useCallback(() => {
    Promise.all([getNotificationPermission(), getExactAlarmPermission(), scheduledReminderCount()])
      .then(([permission, exact, scheduled]) => setStatus({ permission, exact, scheduled }))
      .catch(() => setStatus(null));
  }, []);
  useFocusEffect(
    useCallback(() => {
      refresh();
      const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
      // Los avisos se reprograman en segundo plano tras cada cambio: refresca el contador.
      const timer = setTimeout(refresh, 1500);
      return () => {
        sub.remove();
        clearTimeout(timer);
      };
    }, [refresh]),
  );
  return { status, refresh };
}

export default function HogarScreen() {
  const { household } = useHousehold();
  const me = useMe();
  const { status, refresh } = useNotificationStatus();
  const [testSent, setTestSent] = useState(false);
  if (!household || !me) return null;

  const defaultTime = me.defaultReminderMinutes;
  const setDefault = (minutes: number | null) => {
    setDefaultReminder(db, me.id, minutes, new Date());
    if (minutes !== null)
      ensureNotificationPermission()
        .then(refresh)
        .catch(() => undefined);
    setTimeout(refresh, 1500);
  };

  const allow = async () => {
    const granted = await ensureNotificationPermission();
    if (!granted) await Linking.openSettings();
    refresh();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View>
          <Text style={styles.subtitle}>{household.name}</Text>
          <Text accessibilityRole="header" style={styles.title}>
            Hogar
          </Text>
        </View>

        <SectionTitle>Avisos</SectionTitle>
        <Card style={{ gap: spacing.md }}>
          <View style={styles.row}>
            <View style={{ flex: 1, gap: 2 }}>
              <FieldLabel>Hora por defecto</FieldLabel>
              <Text style={styles.help}>
                {defaultTime === null
                  ? 'Solo avisan las tareas con hora propia y las rutinas.'
                  : `Cada tarea pendiente sin hora propia avisa a las ${formatTime(defaultTime)}.`}
              </Text>
            </View>
            {defaultTime !== null && (
              <Button
                label={formatTime(defaultTime)}
                variant="secondary"
                onPress={() => pickTime(defaultTime, setDefault)}
              />
            )}
            <Switch
              accessibilityLabel="Aviso por defecto"
              value={defaultTime !== null}
              onValueChange={(on) => setDefault(on ? 9 * 60 : null)}
              trackColor={{ true: colors.primary, false: colors.border }}
              thumbColor={colors.surface}
            />
          </View>
          <Text style={styles.help}>
            Una tarea vencida vuelve a avisar cada día (una vez). Puedes fijar otra hora en cada
            tarea, y las tareas de una rutina usan el aviso de la rutina.
          </Text>
        </Card>

        <Card style={{ gap: spacing.md }}>
          <FieldLabel>Permisos de Android</FieldLabel>
          <Text style={styles.help}>
            Notificaciones:{' '}
            <Text style={styles.strong}>
              {status?.permission === 'granted' ? 'permitidas' : 'sin permiso'}
            </Text>
            {'\n'}Hora exacta:{' '}
            <Text style={styles.strong}>
              {status?.exact ? 'permitida' : 'no (pueden llegar unos minutos tarde)'}
            </Text>
            {'\n'}Avisos programados (próximos 7 días):{' '}
            <Text style={styles.strong}>{status?.scheduled ?? '—'}</Text>
          </Text>
          {status?.permission !== 'granted' && (
            <Button label="Permitir notificaciones" onPress={allow} />
          )}
          {status && !status.exact && (
            <Button
              label="Permitir avisos a la hora exacta"
              variant="secondary"
              onPress={() =>
                requestExactAlarmPermission()
                  .then(refresh)
                  .catch(() => undefined)
              }
            />
          )}
          <Button
            label={testSent ? 'Enviado: llega en 5 segundos' : 'Probar un aviso'}
            variant="secondary"
            disabled={testSent}
            onPress={async () => {
              await ensureNotificationPermission();
              await sendTestReminder(5);
              setTestSent(true);
              setTimeout(() => setTestSent(false), 6000);
              refresh();
            }}
          />
          <Text style={styles.help}>
            Si un aviso no llega con la app cerrada, quita Hogarín de la optimización de batería:
            Ajustes › Aplicaciones › Hogarín › Batería › Sin restricciones. En Xiaomi, activa
            también «Inicio automático».
          </Text>
          <Button
            label="Abrir ajustes de la app"
            variant="secondary"
            onPress={() => Linking.openSettings()}
          />
        </Card>

        <SectionTitle>Tú</SectionTitle>
        <Card style={{ gap: spacing.xs }}>
          <Text style={styles.strong}>{me.name}</Text>
          <Text style={styles.help}>Los avisos de este móvil son los tuyos.</Text>
        </Card>

        <SectionTitle>Próximamente</SectionTitle>
        <Card style={{ gap: spacing.xs }}>
          <Text style={styles.help}>
            · Invitar a tu pareja por enlace o QR{'\n'}· Reparto por carga y apartado «Ambos»{'\n'}·
            Ausencias, vacaciones y copia de seguridad
          </Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, paddingBottom: 60, gap: spacing.lg },
  subtitle: { fontSize: 13, color: colors.textSecondary },
  title: { fontSize: 30, fontWeight: '700', color: colors.ink, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  help: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  strong: { fontWeight: '700', color: colors.ink },
});
