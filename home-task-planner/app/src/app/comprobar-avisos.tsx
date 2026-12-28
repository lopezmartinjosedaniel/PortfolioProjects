import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { setDefaultReminder } from '@/db/habitsRepo';
import { useMe } from '@/db/hooks';
import {
  BATTERY_STEPS,
  BRAND_NAMES,
  checkSummary,
  type CheckAction,
  type CheckItem,
} from '@/domain/noticeCheck';
import {
  deviceBrand,
  gatherNoticeCheck,
  openAppSettings,
  openBatterySettings,
  openChannelSettings,
  openXiaomiAutostart,
} from '@/notifications/noticeCheck';
import { sendTestReminder } from '@/notifications/schedule';
import { ensureNotificationPermission, requestExactAlarmPermission } from '@/notifications/setup';
import { Button, Card } from '@/ui/components';
import { colors, fonts, heading, radius, spacing } from '@/ui/theme';

const iconOf = (state: CheckItem['state']) =>
  state === 'ok'
    ? { name: 'checkmark' as const, color: colors.primaryDark, bg: colors.primarySoft }
    : state === 'warn'
      ? { name: 'alert' as const, color: colors.warningText, bg: colors.warningSoft }
      : { name: 'close' as const, color: colors.dangerText, bg: colors.dangerSoft };

/**
 * Comprobar avisos (0.89, lienzo de UX 26, QA2): cada cosa que puede impedir que lleguen, con ✓
 * o con un botón al ajuste de Android, y los pasos de la batería de cada marca. Se vuelve a
 * comprobar al volver a la app.
 */
export default function ComprobarAvisos() {
  const me = useMe();
  const remindersOn = me?.defaultReminderMinutes != null;
  const [items, setItems] = useState<CheckItem[] | null>(null);
  const [testSent, setTestSent] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const brand = deviceBrand();

  const refresh = useCallback(() => {
    gatherNoticeCheck(remindersOn)
      .then(setItems)
      .catch(() => setItems([]));
  }, [remindersOn]);

  useFocusEffect(
    useCallback(() => {
      refresh();
      const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
      return () => sub.remove();
    }, [refresh]),
  );

  const act = async (kind: CheckAction) => {
    if (kind === 'permission') {
      const ok = await ensureNotificationPermission();
      if (!ok) await openAppSettings();
    } else if (kind === 'appSettings') await openAppSettings();
    else if (kind === 'exact') await requestExactAlarmPermission().catch(() => undefined);
    else if (kind === 'channels') await openChannelSettings();
    else if (kind === 'remindersOn' && me) setDefaultReminder(db, me.id, 9 * 60, new Date());
    else if (kind === 'battery') {
      setShowSteps(true);
      return;
    }
    refresh();
  };

  const batteryBad = items?.some((i) => i.id === 'battery' && i.state === 'bad') ?? false;

  return (
    <View style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.summary}>{items ? checkSummary(items) : 'Comprobando…'}</Text>
        {items && items.length > 0 && (
          <Card style={{ gap: 0, paddingVertical: spacing.xs }}>
            {items.map((i, n) => {
              const icon = iconOf(i.state);
              return (
                <View key={i.id} style={[styles.row, n > 0 && styles.divider]}>
                  <View style={[styles.icon, { backgroundColor: icon.bg }]}>
                    <Ionicons name={icon.name} size={16} color={icon.color} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.title}>{i.title}</Text>
                    <Text style={styles.body}>{i.body}</Text>
                  </View>
                  {i.action && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${i.action.label}: ${i.title}`}
                      hitSlop={8}
                      onPress={() => void act(i.action!.kind)}
                    >
                      <Text style={styles.action}>{i.action.label}</Text>
                    </Pressable>
                  )}
                </View>
              );
            })}
          </Card>
        )}
        {(showSteps || batteryBad) && (
          <Card style={{ gap: spacing.md }}>
            <Text style={styles.stepsTitle}>
              Ahorro de batería{brand === 'other' ? '' : ` en ${BRAND_NAMES[brand]}`}
            </Text>
            {BATTERY_STEPS[brand].map((s, n) => (
              <Text key={s} style={styles.step}>
                <Text style={{ fontWeight: '700' }}>{n + 1}.</Text> {s}
              </Text>
            ))}
            <Button label="Abrir el ajuste de batería" onPress={() => void openBatterySettings()} />
            {brand === 'xiaomi' && (
              <Button
                label="Abrir inicio automático"
                variant="secondary"
                onPress={() => void openXiaomiAutostart()}
              />
            )}
            <Button
              label="Abrir ajustes de la app"
              variant="secondary"
              onPress={() => void openAppSettings()}
            />
            <Text style={styles.body}>Al volver, Hogarín lo comprueba otra vez.</Text>
          </Card>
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
          }}
        />
        <Text style={styles.body}>
          Prueba también con la app cerrada: si el aviso de prueba no llega, casi siempre es el
          ahorro de batería.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 60, gap: spacing.md },
  summary: { fontSize: heading(18), fontFamily: fonts.heading, color: colors.ink },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  icon: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 15, fontWeight: '600', color: colors.ink },
  body: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  action: { fontSize: 15, fontWeight: '700', color: colors.primary },
  stepsTitle: { fontSize: 16, fontWeight: '800', color: colors.ink },
  step: { fontSize: 14, lineHeight: 21, color: colors.ink },
});
