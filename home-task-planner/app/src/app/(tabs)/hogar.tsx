import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, AppState, Linking, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { db } from '@/db/client';
import { setDefaultReminder } from '@/db/habitsRepo';
import { isAdmin, ownerMemberId, setAdmin } from '@/db/admin';
import { isOffline, MAX_MEMBERS } from '@/db/offline';
import {
  useChosenAdmins,
  useHousehold,
  useLocalSetting,
  useMe,
  useMembers,
  useTaskViews,
  MASCOT_KEY,
  useMascotOn,
} from '@/db/hooks';
import { currentLoads, removeMember } from '@/db/sharing';
import { toISODate } from '@/domain/dates';
import { loadPoints } from '@/domain/rotation';
import { formatTime } from '@/domain/time';
import { useToday } from '@/lib/useToday';
import { setWeeklyNotice, WEEKLY_NOTICE_KEY } from '@/lib/weeklyNotice';
import { BRING_SHORTCUT_KEY } from '@/lib/bring';
import { setLocal } from '@/db/personalRepo';
import { scheduledReminderCount, sendTestReminder } from '@/notifications/schedule';
import {
  ensureNotificationPermission,
  getExactAlarmPermission,
  getNotificationPermission,
  requestExactAlarmPermission,
  type PermissionState,
} from '@/notifications/setup';
import { syncNow, useSyncStatus, type SyncStatus } from '@/sync/manager';
import { Button, Card, Chip, FieldLabel, SectionTitle } from '@/ui/components';
import { VersionCard } from '@/ui/VersionCard';
import { AchievementBadges } from '@/ui/AchievementBadges';
import { setThemePreference } from '@/ui/ThemeBridge';
import { readThemePreference, type ThemePreference } from '@/ui/theme';
import { MemberBadge } from '@/ui/MemberBadge';
import { pickTime } from '@/ui/pickTime';
import { ErrorCard } from '@/ui/ErrorCard';
import { RecoveryCard } from '@/ui/RecoveryCard';
import { Mascot } from '@/ui/Mascot';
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

function syncText(s: SyncStatus): string {
  if (s.phase === 'syncing') return 'Sincronizando…';
  const last = s.lastSyncAt
    ? `Última vez: ${new Date(s.lastSyncAt).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}.`
    : 'Aún no se ha sincronizado.';
  const pending = s.pending > 0 ? ` ${s.pending} cambios por subir.` : '';
  return `${last}${pending}`;
}

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: 'auto', label: 'Automático' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
];

export default function HogarScreen() {
  const { household } = useHousehold();
  const me = useMe();
  const weeklyOn = useLocalSetting(WEEKLY_NOTICE_KEY) !== 'off';
  const bringOn = useLocalSetting(BRING_SHORTCUT_KEY) !== 'off';
  const mascotOn = useMascotOn();
  const [theme, setTheme] = useState<ThemePreference>(readThemePreference);
  const people = useMembers();
  const chosenAdmins = useChosenAdmins();
  // Quien creó el hogar: la persona más antigua (useMembers ya refresca al cambiar).
  const owner = people.length ? ownerMemberId(db) : null;
  const today = useToday();
  // Suscribe la pantalla a los cambios de tareas para que la carga se recalcule al completar.
  useTaskViews(today);
  const loads = currentLoads(db, today);
  const sync = useSyncStatus();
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

        <SectionTitle>Tú</SectionTitle>
        <Card style={{ gap: spacing.sm }}>
          <Button
            label="Mi rutina y preferencias"
            variant="secondary"
            onPress={() => router.push('/perfil')}
          />
          <Button
            label="Ver sugerencias"
            variant="secondary"
            onPress={() => router.push('/sugerencias')}
          />
          <Button
            label="Ausencias y vacaciones"
            variant="secondary"
            onPress={() => router.push('/ausencias')}
          />
          <Button
            label="Ver el tutorial"
            variant="secondary"
            onPress={() => router.navigate({ pathname: '/', params: { tour: 'otra' } })}
          />
        </Card>

        <SectionTitle>Logros del hogar</SectionTitle>
        <AchievementBadges today={today} />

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
          <View style={styles.row}>
            <View style={{ flex: 1, gap: 2 }}>
              <FieldLabel>Resumen semanal</FieldLabel>
              <Text style={styles.help}>
                El domingo a las 19:00, lo hecho en la semana y lo que viene.
              </Text>
            </View>
            <Switch
              accessibilityLabel="Aviso del resumen semanal"
              value={weeklyOn}
              onValueChange={setWeeklyNotice}
              trackColor={{ true: colors.primary, false: colors.border }}
              thumbColor={colors.surface}
            />
          </View>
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

        <SectionTitle>Aspecto</SectionTitle>
        <Card style={{ gap: spacing.md }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {THEMES.map((t) => (
              <Chip
                key={t.value}
                label={t.label}
                selected={theme === t.value}
                onPress={() => {
                  setTheme(t.value);
                  setThemePreference(t.value);
                }}
              />
            ))}
          </View>
          <Text style={styles.help}>
            «Automático» sigue al móvil (también si cambia solo por la noche). Al cambiar, la app se
            recarga un momento.
          </Text>
          <View style={styles.row}>
            {mascotOn && <Mascot expression="wink" size={44} />}
            <View style={{ flex: 1, gap: 2 }}>
              <FieldLabel>Hogarín, la mascota</FieldLabel>
              <Text style={styles.help}>
                Te acompaña en las listas vacías, las novedades y cuando terminas lo de hoy.
              </Text>
            </View>
            <Switch
              accessibilityLabel="Mostrar a Hogarín, la mascota"
              value={mascotOn}
              onValueChange={(on) => setLocal(db, MASCOT_KEY, on ? null : 'off')}
              trackColor={{ true: colors.primary, false: colors.border }}
              thumbColor={colors.surface}
            />
          </View>
        </Card>

        <SectionTitle>Lista de la compra</SectionTitle>
        <Card style={{ gap: spacing.md }}>
          <View style={styles.row}>
            <View style={{ flex: 1, gap: 2 }}>
              <FieldLabel>Accesos a Bring!</FieldLabel>
              <Text style={styles.help}>
                El carrito de Hoy y el de las tareas de compra («Hacer la compra», «Comprar…») abren
                Bring!. Si no está instalada, abren su ficha en Google Play.
              </Text>
            </View>
            <Switch
              accessibilityLabel="Accesos a Bring!"
              value={bringOn}
              onValueChange={(on) => setLocal(db, BRING_SHORTCUT_KEY, on ? null : 'off')}
              trackColor={{ true: colors.primary, false: colors.border }}
              thumbColor={colors.surface}
            />
          </View>
        </Card>

        <SectionTitle>Personas</SectionTitle>
        <Card style={{ gap: spacing.md }}>
          {people.map((p) => (
            <View key={p.id} style={styles.row}>
              <MemberBadge who={{ name: p.name, color: p.color }} size={32} />
              <View style={{ flex: 1 }}>
                <Text style={styles.strong}>
                  {p.name}
                  {p.id === me.id ? ' (tú)' : ''}
                </Text>
                <Text style={styles.help}>
                  {loadPoints(loads.get(p.id) ?? 0)} puntos de carga en 14 días
                </Text>
                {isOffline(p) && p.id !== me.id && (
                  <Text style={styles.help}>Sin móvil · la gestiona un admin</Text>
                )}
                {p.id === owner ? (
                  <Text style={styles.admin}>Admin · creó el hogar</Text>
                ) : me.id === owner && !isOffline(p) ? (
                  <View style={styles.adminRow}>
                    <Text style={styles.help}>Admin</Text>
                    <Switch
                      accessibilityLabel={`Admin: ${p.name}`}
                      value={chosenAdmins.includes(p.id)}
                      onValueChange={(v) => setAdmin(db, p.id, v, new Date())}
                    />
                  </View>
                ) : chosenAdmins.includes(p.id) ? (
                  <Text style={styles.admin}>Admin</Text>
                ) : null}
              </View>
              {p.id !== me.id && sync.configured && (
                <Button
                  label={isOffline(p) ? 'Darle la app' : 'Nuevo móvil'}
                  variant="secondary"
                  onPress={() => router.push({ pathname: '/invitar', params: { member: p.id } })}
                />
              )}
              {p.id !== me.id && (
                <Button
                  label="Sacar"
                  variant="secondary"
                  onPress={() =>
                    Alert.alert(
                      'Sacar del hogar',
                      `${p.name} dejará de ver el hogar. Su historial se conserva y sus tareas se reparten.`,
                      [
                        { text: 'Cancelar', style: 'cancel' },
                        {
                          text: 'Sacar',
                          style: 'destructive',
                          onPress: () => {
                            const now = new Date();
                            removeMember(db, p.id, toISODate(now), now);
                          },
                        },
                      ],
                    )
                  }
                />
              )}
            </View>
          ))}
          {isAdmin(db) && people.length < MAX_MEMBERS && (
            <Button
              label="Añadir persona sin móvil"
              variant="secondary"
              onPress={() => router.push('/persona-sin-movil')}
            />
          )}
          {people.length > 1 && (
            <Button label="Reparto de la semana" onPress={() => router.push('/reparto')} />
          )}
          <Button
            label="Gastos del hogar"
            variant="secondary"
            onPress={() => router.push('/gastos')}
          />
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button
              label="Resumen semanal"
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => router.push('/resumen')}
            />
            <Button
              label="Resumen del mes"
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => router.push('/resumen-mes')}
            />
          </View>
          <Button
            label="Estadísticas"
            variant="secondary"
            onPress={() => router.push('/estadisticas')}
          />
          <Text style={styles.help}>
            Las tareas que rotan van a quien menos carga lleva (minutos × intensidad, últimos 14
            días). Las conjuntas cuentan enteras para cada uno.
          </Text>
          {sync.configured && people.length < MAX_MEMBERS && (
            <Button label="Invitar a alguien" onPress={() => router.push('/invitar')} />
          )}
        </Card>

        <SectionTitle>Seguridad</SectionTitle>
        <RecoveryCard allowRegenerate />
        <Button
          label="Copia de seguridad"
          variant="secondary"
          onPress={() => router.push('/copia')}
        />

        <SectionTitle>Sincronización</SectionTitle>
        <Card style={{ gap: spacing.sm }}>
          {sync.configured ? (
            <>
              <Text style={styles.help}>{syncText(sync)}</Text>
              {sync.phase === 'error' && sync.error && <ErrorCard error={sync.error} />}
              <Button
                label="Sincronizar ahora"
                variant="secondary"
                disabled={sync.phase === 'syncing'}
                onPress={() => void syncNow()}
              />
            </>
          ) : (
            <Text style={styles.help}>
              Esta versión no tiene servidor configurado: el hogar solo está en este móvil.
            </Text>
          )}
        </Card>

        <SectionTitle>Versión</SectionTitle>
        <VersionCard />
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
  admin: { fontSize: 12, fontWeight: '700', color: colors.primary, marginTop: 2 },
  adminRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
