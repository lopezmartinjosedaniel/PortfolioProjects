import { router, useFocusEffect } from 'expo-router';
import { requestPinWidget } from 'react-native-android-widget';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type LayoutChangeEvent,
  type ScrollViewInstance,
  AppState,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { db } from '@/db/client';
import { setDefaultReminder } from '@/db/habitsRepo';
import {
  useGroupLink,
  useHousehold,
  useLocalSetting,
  useMe,
  useMembers,
  MASCOT_KEY,
  useMascotOn,
} from '@/db/hooks';
import { GROUP_APP_NAME } from '@/domain/groupChat';
import { IS_WEB } from '@/lib/platform';
import { WebNoticesCard } from '@/ui/WebNoticesCard';
import { useLayoutClass } from '@/ui/layout';
import { RoutePane, usePaneNav } from '@/ui/RoutePane';
import { TwoPane } from '@/ui/TwoPane';
import { GroupLinkSheet } from '@/ui/GroupChat';
import { formatTime } from '@/domain/time';
import { setWeeklyNotice, WEEKLY_NOTICE_KEY } from '@/lib/weeklyNotice';
import {
  DIGEST_TIME_KEY,
  parseDigestMinutes,
  REMINDER_MODE_KEY,
  setDigestMinutes,
  setReminderMode,
} from '@/lib/reminderMode';
import {
  LOCK_LEVELS,
  LOCK_SCREEN_KEY,
  lockLevelLabel,
  parseLockLevel,
  type LockLevel,
} from '@/domain/lockScreen';
import { parseReminderMode, type ReminderMode } from '@/domain/reminders';
import { refreshTimerNotification } from '@/notifications/timerNotification';
import { OptionSheet } from '@/ui/OptionSheet';
import { BRING_SHORTCUT_KEY } from '@/lib/bring';
import { setLocal } from '@/db/personalRepo';
import { Toggle } from '@/ui/Toggle';
import { ChatSettings } from '@/ui/ChatSettings';
import { CalendarSettings } from '@/ui/CalendarSettings';
import { CONFETTI_KEY } from '@/ui/celebrations';
import { AMOUNT_LABEL, AMOUNTS, parseAmount } from '@/domain/confetti';
import { currentAccountId, isOperator } from '@/sync/supabase';
import { FESTIVE_KEY, festiveHelp } from '@/domain/festive';
import { readFestiveSettings } from '@/db/festiveSettings';
import { canSwitchIcon } from '@/lib/festiveIcon';
import { MASCOT_COLOR_KEY, MASCOT_COLORS, parseMascotColor } from '@/domain/mascot';
import { useToday } from '@/lib/useToday';
import { STREAK_WIDGET, TIME_WIDGET } from '@/widget/StatWidgets';
import { WIDGET_NAME } from '@/widget/TodayWidget';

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
import { REQUEST_NOTICES_KEY } from '@/notifications/requestNotices';
import { THANKS_NOTICES_KEY } from '@/notifications/thanksNotices';
import { setColorSource, setThemePreference } from '@/ui/ThemeBridge';
import { validTones } from '@/ui/dynamicColor';
import { requestAddTile, systemColors, type TileRequest } from '@/lib/androidExtras';
import { colorSource, fonts, readThemePreference, type ThemePreference, heading } from '@/ui/theme';
import { pickTime } from '@/ui/pickTime';
import { ErrorCard } from '@/ui/ErrorCard';
import { RecoveryCard } from '@/ui/RecoveryCard';
import { Mascot } from '@/ui/Mascot';
import { setCalm, useCalm } from '@/ui/calm';
import { colors, spacing } from '@/ui/theme';

const WIDGET_CHOICES = [
  { name: WIDGET_NAME, label: 'Hoy' },
  { name: STREAK_WIDGET, label: 'Racha' },
  { name: TIME_WIDGET, label: 'Tiempo de hoy' },
];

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

// Colores de Material You: solo en Android 12 o posterior.
const dynamicAvailable = validTones(systemColors());

const MODES: { value: ReminderMode; label: string }[] = [
  { value: 'each', label: 'Una a una' },
  { value: 'digest', label: 'Resumen por la mañana' },
  { value: 'both', label: 'Las dos cosas' },
];

const MODE_HELP: Record<ReminderMode, string> = {
  each: 'Cada tarea a su hora. Si varias coinciden, llegan en un solo aviso.',
  digest:
    'Un aviso al día con lo de hoy: cuántas, cuánto tiempo y por cuál empezar. Las tareas con hora propia y las rutinas siguen avisando a su hora.',
  both: 'El resumen por la mañana y, además, cada tarea a su hora.',
};

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: 'auto', label: 'Automático' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
  { value: 'black', label: 'Negro puro' },
];

/** Ajustes de este móvil (0.32, HU14.8): avisos, aspecto, compra, seguridad, sincronización y ayuda. */
export default function AjustesScreen() {
  const { household } = useHousehold();
  const me = useMe();
  // Análisis de uso (0.70): la entrada solo sale si el servidor dice que eres operador.
  const [operator, setOperator] = useState(false);
  // Índice de secciones (PP2 A): dónde empieza cada una dentro del desplazamiento.
  const scroll = useRef<ScrollViewInstance>(null);
  // Tablet (0.110, PL2 A): las secciones a la izquierda y lo que se abre, a la derecha.
  const panes = useLayoutClass() === 'expanded';
  const { route: paneRoute, open } = usePaneNav(panes);
  const [anchors, setAnchors] = useState<Record<string, number>>({});
  const anchor = useCallback(
    (name: string) => (e: LayoutChangeEvent) => {
      const y = e.nativeEvent.layout.y;
      setAnchors((a) => (a[name] === y ? a : { ...a, [name]: y }));
    },
    [],
  );
  // Id de la cuenta anónima de este móvil: para darse de alta como operador.
  const [account, setAccount] = useState<string | null>(null);
  const weeklyOn = useLocalSetting(WEEKLY_NOTICE_KEY) !== 'off';
  const thanksOn = useLocalSetting(THANKS_NOTICES_KEY) !== 'off';
  const requestsOn = useLocalSetting(REQUEST_NOTICES_KEY) !== 'off';
  const mode = parseReminderMode(useLocalSetting(REMINDER_MODE_KEY));
  const digestSaved = parseDigestMinutes(useLocalSetting(DIGEST_TIME_KEY));
  const lockLevel = parseLockLevel(useLocalSetting(LOCK_SCREEN_KEY));
  const [lockSheet, setLockSheet] = useState(false);
  const bringOn = useLocalSetting(BRING_SHORTCUT_KEY) !== 'off';
  // Grupo del hogar (0.79): cambiar o quitar el enlace, solo en un hogar compartido.
  const shared = useMembers().length > 1;
  const group = useGroupLink();
  const [groupSheet, setGroupSheet] = useState(false);
  const mascotOn = useMascotOn();
  const calm = useCalm();
  const festiveOn = useLocalSetting(FESTIVE_KEY) !== 'off';
  const mascotColor = parseMascotColor(useLocalSetting(MASCOT_COLOR_KEY));
  const today = useToday();
  const confettiAmount = parseAmount(useLocalSetting(CONFETTI_KEY));
  const [theme, setTheme] = useState<ThemePreference>(readThemePreference);
  const sync = useSyncStatus();
  // Se vuelve a mirar tras cada sincronización: la cuenta se crea en la primera.
  useEffect(() => {
    if (sync.phase === 'syncing') return;
    isOperator()
      .then(setOperator)
      .catch(() => setOperator(false));
    currentAccountId()
      .then(setAccount)
      .catch(() => setAccount(null));
  }, [sync.phase]);
  const { status, refresh } = useNotificationStatus();
  const [testSent, setTestSent] = useState(false);
  const [tile, setTile] = useState<TileRequest | null>(null);
  if (!household || !me) return null;

  const defaultTime = me.defaultReminderMinutes;
  const digestTime = digestSaved ?? defaultTime ?? 9 * 60;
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
    <View style={styles.safe}>
      <TwoPane enabled={panes} detail={<RoutePane route={paneRoute} />}>
        <ScrollView ref={scroll} contentContainerStyle={styles.content}>
          {/* Índice (0.105, lienzo de UX 46.3, PP2 A): salta a cada sección. */}
          <View
            style={styles.index}
            accessibilityRole="toolbar"
            accessibilityLabel="Ir a una sección"
          >
            {INDEX.filter((n) => anchors[n] !== undefined).map((n) => (
              <Chip
                key={n}
                label={n}
                selected={false}
                onPress={() => scroll.current?.scrollTo({ y: Math.max(0, (anchors[n] ?? 0) - 8) })}
              />
            ))}
          </View>
          {/* En el navegador no hay avisos locales (versión web, 0.112). */}
          {!IS_WEB && (
            <>
              <SectionTitle onLayout={anchor('Avisos')}>Avisos</SectionTitle>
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
                  <Toggle
                    accessibilityLabel="Aviso por defecto"
                    value={defaultTime !== null}
                    onValueChange={(on) => setDefault(on ? 9 * 60 : null)}
                  />
                </View>
                <Text style={styles.help}>
                  Una tarea vencida vuelve a avisar cada día (una vez). Puedes fijar otra hora en
                  cada tarea, y las tareas de una rutina usan el aviso de la rutina.
                </Text>
                <View style={{ gap: spacing.sm }}>
                  <FieldLabel>Cómo te aviso</FieldLabel>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                    {MODES.map((m) => (
                      <Chip
                        key={m.value}
                        label={m.label}
                        selected={mode === m.value}
                        onPress={() => setReminderMode(m.value)}
                      />
                    ))}
                  </View>
                  <Text style={styles.help}>{MODE_HELP[mode]}</Text>
                </View>
                {mode !== 'each' && (
                  <View style={styles.row}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <FieldLabel>Hora del resumen</FieldLabel>
                      <Text style={styles.help}>
                        Si no hay nada para hoy, no avisa. Se aparta de tus horas de dormir.
                      </Text>
                    </View>
                    <Button
                      label={formatTime(digestTime)}
                      variant="secondary"
                      onPress={() => pickTime(digestTime, setDigestMinutes)}
                    />
                  </View>
                )}
                <View style={styles.row}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <FieldLabel>Resumen semanal</FieldLabel>
                    <Text style={styles.help}>
                      El domingo a las 19:00, lo hecho en la semana y lo que viene.
                    </Text>
                  </View>
                  <Toggle
                    accessibilityLabel="Aviso del resumen semanal"
                    value={weeklyOn}
                    onValueChange={setWeeklyNotice}
                  />
                </View>
                <View style={styles.row}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <FieldLabel>Peticiones</FieldLabel>
                    <Text style={styles.help}>
                      Cuando te piden algo o te contestan a lo que pediste.
                    </Text>
                  </View>
                  <Toggle
                    accessibilityLabel="Aviso de las peticiones"
                    value={requestsOn}
                    onValueChange={(on) => setLocal(db, REQUEST_NOTICES_KEY, on ? null : 'off')}
                  />
                </View>
                <View style={styles.row}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <FieldLabel>Gracias</FieldLabel>
                    <Text style={styles.help}>
                      Cuando alguien te da las gracias por algo que hiciste.
                    </Text>
                  </View>
                  <Toggle
                    accessibilityLabel="Aviso de las gracias"
                    value={thanksOn}
                    onValueChange={(on) => setLocal(db, THANKS_NOTICES_KEY, on ? null : 'off')}
                  />
                </View>
                <View style={styles.row}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <FieldLabel>En la pantalla bloqueada</FieldLabel>
                    <Text style={styles.help}>
                      {LOCK_LEVELS.find((l) => l.value === lockLevel)!.help}
                    </Text>
                  </View>
                  <Button
                    label={lockLevelLabel(lockLevel)}
                    variant="secondary"
                    onPress={() => setLockSheet(true)}
                  />
                </View>
              </Card>
              <OptionSheet<LockLevel>
                visible={lockSheet}
                title="En la pantalla bloqueada"
                options={LOCK_LEVELS.map((l) => ({ value: l.value, label: l.label, hint: l.help }))}
                value={lockLevel}
                onPick={(level) => {
                  // Ajuste de este móvil (0.88, PB1–PB5): los avisos pendientes se vuelven a programar.
                  setLocal(db, LOCK_SCREEN_KEY, level === 'all' ? null : level);
                  setLockSheet(false);
                  refreshTimerNotification().catch(() => undefined);
                }}
                onClose={() => setLockSheet(false)}
              />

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
                <Button label="Comprobar avisos" onPress={() => open('/comprobar-avisos')} />
                <Text style={styles.help}>
                  Si un aviso no llega con la app cerrada, «Comprobar avisos» mira el permiso, la
                  hora exacta, el ahorro de batería y los tipos de aviso, y te lleva a cada ajuste.
                </Text>
                <Button
                  label="Abrir ajustes de la app"
                  variant="secondary"
                  onPress={() => Linking.openSettings()}
                />
              </Card>
            </>
          )}

          {IS_WEB && <WebNoticesCard />}

          <SectionTitle onLayout={anchor('Aspecto')}>Aspecto</SectionTitle>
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
              «Automático» sigue al móvil (también si cambia solo por la noche). «Negro puro» es el
              oscuro con fondo negro, para pantallas OLED. Al cambiar, la app se recarga un momento.
            </Text>
            {dynamicAvailable && (
              <View style={{ gap: spacing.sm }}>
                <FieldLabel>Color</FieldLabel>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  <Chip
                    label="Verde de Hogarín"
                    selected={colorSource === 'hogarin'}
                    onPress={() => setColorSource('hogarin')}
                  />
                  <Chip
                    label="Colores del móvil"
                    selected={colorSource === 'movil'}
                    onPress={() => setColorSource('movil')}
                  />
                </View>
                <Text style={styles.help}>
                  Con «Colores del móvil», los botones, el anillo y las pestañas toman los colores
                  de tu fondo de pantalla. Hogarín, los colores de cada persona y los de las
                  vencidas no cambian.
                </Text>
              </View>
            )}
            <View style={styles.row}>
              <View style={{ flex: 1, gap: 2 }}>
                <FieldLabel>Modo calma</FieldLabel>
                <Text style={styles.help}>
                  Lo atrasado en ámbar en vez de rojo, sin contar las vencidas ni las aplazadas y
                  con «toca desde el jueves» en lugar de «vencida hace 4 días». Solo en este móvil.
                </Text>
              </View>
              <Toggle
                accessibilityLabel="Modo calma"
                value={calm}
                onValueChange={(on) => setCalm(db, on)}
              />
            </View>
            <View style={styles.row}>
              {mascotOn && <Mascot expression="wink" size={44} />}
              <View style={{ flex: 1, gap: 2 }}>
                <FieldLabel>Hogarín, la mascota</FieldLabel>
                <Text style={styles.help}>
                  Te acompaña en las listas vacías, las novedades y cuando terminas lo de hoy.
                </Text>
              </View>
              <Toggle
                accessibilityLabel="Mostrar a Hogarín, la mascota"
                value={mascotOn}
                onValueChange={(on) => setLocal(db, MASCOT_KEY, on ? null : 'off')}
              />
            </View>
            {mascotOn && (
              <View style={[styles.row, { paddingLeft: spacing.lg }]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityHint="Abre los festivos, las fiestas y el icono de la app"
                  onPress={() => open('/fiestas')}
                  style={{ flex: 1, gap: 2 }}
                >
                  <FieldLabel>Disfraces en fiestas ›</FieldLabel>
                  <Text style={styles.help}>
                    {festiveOn
                      ? festiveHelp(today, readFestiveSettings(db))
                      : 'Toca para elegir festivos y fiestas.'}
                  </Text>
                </Pressable>
                <Toggle
                  accessibilityLabel="Disfraces de Hogarín en fiestas"
                  value={festiveOn}
                  onValueChange={(on) => {
                    setLocal(db, FESTIVE_KEY, on ? null : 'off');
                    // Al encenderlos se ofrece también el icono (IC2 A).
                    if (on && canSwitchIcon()) open('/fiestas');
                  }}
                />
              </View>
            )}
            {mascotOn && (
              <View style={{ gap: spacing.sm, paddingLeft: spacing.lg }}>
                <FieldLabel>Color de Hogarín</FieldLabel>
                <Text style={styles.help}>
                  Solo cambia la mascota, también en el widget. El logo y el icono de la app siguen
                  en verde.
                </Text>
                <View style={styles.swatches}>
                  {MASCOT_COLORS.map((c) => {
                    const on = c.key === mascotColor;
                    return (
                      <Pressable
                        key={c.key}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: on }}
                        accessibilityLabel={`Hogarín de color ${c.label.toLowerCase()}`}
                        onPress={() =>
                          setLocal(db, MASCOT_COLOR_KEY, c.key === 'verde' ? null : c.key)
                        }
                        hitSlop={4}
                        style={[
                          styles.swatch,
                          {
                            backgroundColor: c.swatch,
                            borderColor: on ? colors.ink : colors.surface,
                          },
                        ]}
                      />
                    );
                  })}
                </View>
              </View>
            )}
            {!IS_WEB && (
              <>
                <View style={{ gap: spacing.sm }}>
                  <FieldLabel>Widgets en la pantalla de inicio</FieldLabel>
                  <Text style={styles.help}>
                    «Hoy» con tus tareas; «Racha», Hogarín con los días seguidos al día; «Tiempo de
                    hoy», lo que te queda en minutos. Toca uno para ponerlo.
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                    {WIDGET_CHOICES.map((w) => (
                      <Chip
                        key={w.name}
                        label={w.label}
                        selected={false}
                        onPress={() =>
                          void requestPinWidget({ widgetName: w.name }).catch(() => undefined)
                        }
                      />
                    ))}
                  </View>
                </View>
                <View style={{ gap: spacing.sm }}>
                  <FieldLabel>Ficha de Ajustes rápidos</FieldLabel>
                  <Text style={styles.help}>
                    {tile === 'unsupported'
                      ? 'Desliza dos veces desde arriba, toca el lápiz y arrastra «Hogarín» a tus fichas.'
                      : tile === 'added' || tile === 'already'
                        ? 'Ya la tienes: desliza dos veces desde arriba y toca «Hogarín».'
                        : 'En el panel de Android, «Hogarín» dice cuántas te quedan hoy y te deja apuntar algo hecho o añadir una tarea sin abrir la app.'}
                  </Text>
                  {tile !== 'unsupported' && tile !== 'added' && tile !== 'already' && (
                    <Button
                      label="Añadir la ficha"
                      variant="secondary"
                      onPress={() => void requestAddTile().then(setTile)}
                    />
                  )}
                </View>
              </>
            )}
            <View style={{ gap: spacing.sm }}>
              <FieldLabel>Confeti</FieldLabel>
              <Text style={styles.help}>
                Al marcar una tarea, al acabar lo de hoy o una rutina, con cada trofeo (en su
                metal), con las gracias y en las fiestas. Si tienes «Quitar animaciones» en el
                móvil, no sale.
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                {AMOUNTS.map((a) => (
                  <Chip
                    key={a}
                    label={AMOUNT_LABEL[a]}
                    selected={confettiAmount === a}
                    onPress={() => setLocal(db, CONFETTI_KEY, a === 'normal' ? null : a)}
                  />
                ))}
              </View>
            </View>
          </Card>

          <SectionTitle onLayout={anchor('Lista de la compra')}>Lista de la compra</SectionTitle>
          <Card style={{ gap: spacing.md }}>
            <View style={styles.row}>
              <View style={{ flex: 1, gap: 2 }}>
                <FieldLabel>Accesos a Bring!</FieldLabel>
                <Text style={styles.help}>
                  El carrito de Hoy y el de las tareas de compra («Hacer la compra», «Comprar…»)
                  abren Bring!. Si no está instalada, abren su ficha en Google Play.
                </Text>
              </View>
              <Toggle
                accessibilityLabel="Accesos a Bring!"
                value={bringOn}
                onValueChange={(on) => setLocal(db, BRING_SHORTCUT_KEY, on ? null : 'off')}
              />
            </View>
          </Card>

          {!IS_WEB && (
            <>
              <SectionTitle onLayout={anchor('Calendario del móvil')}>
                Calendario del móvil
              </SectionTitle>
              <CalendarSettings />
            </>
          )}

          {shared && (
            <>
              <SectionTitle onLayout={anchor('Mensajes del hogar')}>
                Mensajes del hogar
              </SectionTitle>
              <ChatSettings />
            </>
          )}

          {shared && (
            <>
              <SectionTitle onLayout={anchor('Grupo del hogar')}>Grupo del hogar</SectionTitle>
              <Card style={{ gap: spacing.md }}>
                <Text style={styles.help}>
                  {group
                    ? `Conectado a un grupo de ${GROUP_APP_NAME[group.app]}. El bocadillo de Hoy lo abre y «Enviar al grupo…» comparte tareas. Hogarín no lee ni guarda los mensajes.`
                    : 'Conecta vuestro grupo de WhatsApp, Telegram o Signal para abrirlo desde Hoy. Hogarín no lee ni guarda los mensajes.'}
                </Text>
                <Button
                  label={group ? 'Cambiar o quitar el grupo' : 'Conectar el grupo'}
                  variant="secondary"
                  onPress={() => setGroupSheet(true)}
                />
              </Card>
              <GroupLinkSheet
                visible={groupSheet}
                onClose={() => setGroupSheet(false)}
                current={group}
              />
            </>
          )}

          <SectionTitle onLayout={anchor('Seguridad')}>Seguridad</SectionTitle>
          <RecoveryCard allowRegenerate />
          <Button label="Copia de seguridad" variant="secondary" onPress={() => open('/copia')} />
          <Button
            label="Privacidad y tus datos"
            variant="secondary"
            onPress={() => open('/privacidad')}
          />
          {operator && (
            <Button
              label="Análisis de uso (operador)"
              variant="secondary"
              onPress={() => open('/analisis')}
            />
          )}

          <SectionTitle onLayout={anchor('Sincronización')}>Sincronización</SectionTitle>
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
                {account && (
                  <View style={styles.account}>
                    <Text style={styles.accountText} selectable numberOfLines={1}>
                      Id de cuenta: {account}
                    </Text>
                    <Button
                      label="Compartir el id"
                      variant="secondary"
                      onPress={() => void Share.share({ message: account })}
                    />
                  </View>
                )}
              </>
            ) : (
              <Text style={styles.help}>
                Esta versión no tiene servidor configurado: el hogar solo está en este móvil.
              </Text>
            )}
          </Card>

          <SectionTitle onLayout={anchor('Ayuda')}>Ayuda</SectionTitle>
          <Card style={{ gap: spacing.sm }}>
            {/* Reportar a la vista (0.105, lienzo de UX 46.3, PP1 A). */}
            <Button label="Reportar un error" onPress={() => router.push('/reportar')} />
            {/* Ayuda en su pantalla (0.103, lienzo de UX 42, UA3 A): preguntas, tutorial y avisos. */}
            <Button
              label="Ayuda, tutorial y sugerencias"
              variant="secondary"
              onPress={() => open('/ayuda')}
            />
          </Card>

          <SectionTitle onLayout={anchor('Versión')}>Versión</SectionTitle>
          <VersionCard />
        </ScrollView>
      </TwoPane>
    </View>
  );
}

/** Secciones del índice de arriba, en orden (las que no se ven no salen). */
const INDEX = [
  'Avisos',
  'Aspecto',
  'Lista de la compra',
  'Calendario del móvil',
  'Seguridad',
  'Sincronización',
  'Ayuda',
];

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 60, gap: spacing.md },
  subtitle: { fontSize: 13, color: colors.textSecondary },
  title: {
    fontSize: heading(26),
    lineHeight: heading(31),
    fontFamily: fonts.heading,
    color: colors.ink,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  help: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  account: { gap: spacing.xs },
  accountText: { fontSize: 12, fontFamily: 'monospace', color: colors.inkMuted },
  strong: { fontWeight: '700', color: colors.ink },
  admin: { fontSize: 12, fontWeight: '700', color: colors.primary, marginTop: 2 },
  adminRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 4 },
  index: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
