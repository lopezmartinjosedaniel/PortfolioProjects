import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useLocalSetting } from '@/db/hooks';
import { IS_WEB } from '@/lib/platform';
import { setUsageConsent, track, USAGE_CONSENT_KEY } from '@/lib/usage';
import { setLocal } from '@/db/personalRepo';
import { firstSteps, type FirstStepKey } from '@/domain/firstSteps';
import { useToday } from '@/lib/useToday';
import { ensureNotificationPermission, getNotificationPermission } from '@/notifications/setup';

import { BottomSheet } from './BottomSheet';
import { Button } from './components';
import { Mascot } from './Mascot';
import { ProgressRing } from './ProgressRing';
import { colors, fonts, heading, radius, spacing } from './theme';

/** «nuevo» o «unido»: se enseña; «oculto»; «hecho:AAAA-MM-DD»: completado ese día. */
export const FIRST_STEPS_KEY = 'primeros.pasos';
/** «Mira el reparto» (quien se une a un hogar) ya se abrió. */
export const FIRST_STEPS_SPLIT_KEY = 'primeros.reparto';

/**
 * «Primeros pasos» en Hoy (0.69, aprobado en el lienzo, tablero 22): cinco cosas para empezar que
 * se tachan solas cuando se hacen, por aquí o por otro camino. Se oculta con ✕ y vuelve desde
 * Ayuda; completada, se despide y al día siguiente desaparece.
 */
export function FirstStepsCard({
  anyDone,
  alone,
  hasWidget,
  hasProfile,
  onPinWidget,
}: {
  anyDone: boolean;
  alone: boolean;
  hasWidget: boolean;
  hasProfile: boolean;
  onPinWidget: () => void;
}) {
  const today = useToday();
  const state = useLocalSetting(FIRST_STEPS_KEY);
  const splitSeen = useLocalSetting(FIRST_STEPS_SPLIT_KEY) === '1';
  const consent = useLocalSetting(USAGE_CONSENT_KEY);
  const [notify, setNotify] = useState(false);
  const [asking, setAsking] = useState(false);
  const [askingUsage, setAskingUsage] = useState(false);

  useEffect(() => {
    const check = () =>
      getNotificationPermission()
        .then((p) => setNotify(p === 'granted'))
        .catch(() => undefined);
    check();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, []);

  const joined = state === 'unido';
  const steps = firstSteps({
    joined,
    web: IS_WEB,
    done: {
      task: anyDone,
      notify,
      people: joined ? splitSeen : !alone,
      routine: hasProfile,
      widget: hasWidget,
    },
  });
  const count = steps.filter((s) => s.done).length;
  const complete = count === steps.length;

  useEffect(() => {
    if (complete && (state === 'nuevo' || state === 'unido')) {
      setLocal(db, FIRST_STEPS_KEY, `hecho:${today}`);
    }
  }, [complete, state, today]);

  if (state === `hecho:${today}`) {
    return (
      <View style={styles.done} accessibilityRole="summary">
        <Mascot size={36} expression="celebrate" />
        <Text style={styles.doneText}>
          ¡Todo listo! Ya sabes lo básico. El tutorial completo está en Ajustes.
        </Text>
      </View>
    );
  }
  if (state !== 'nuevo' && state !== 'unido') return null;

  const go = async (key: FirstStepKey) => {
    if (key === 'task') return;
    if (key === 'notify') {
      track('avisos.explicacion');
      return setAsking(true);
    }
    if (key === 'people') {
      if (joined) {
        setLocal(db, FIRST_STEPS_SPLIT_KEY, '1');
        return router.push('/reparto');
      }
      return router.push('/invitar');
    }
    if (key === 'routine') return router.push({ pathname: '/perfil', params: { inicial: '1' } });
    onPinWidget();
  };

  const allow = async () => {
    setAsking(false);
    track('avisos.activar');
    const ok = await ensureNotificationPermission().catch(() => false);
    track(ok ? 'avisos.permitidos' : 'avisos.denegados');
    if (ok) setNotify(true);
    else await Linking.openSettings();
  };

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <ProgressRing value={count / steps.length} color={colors.primary} size={36} stroke={4} />
        <View style={{ flex: 1 }}>
          <Text
            style={styles.title}
            accessibilityRole="header"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
          >
            Primeros pasos · {count}/{steps.length}
          </Text>
          <Text style={styles.cheer} numberOfLines={1}>
            {CHEERS[Math.min(count, CHEERS.length - 1)]}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ocultar primeros pasos"
          onPress={() => {
            track('primeros.oculto');
            setLocal(db, FIRST_STEPS_KEY, 'oculto');
          }}
          hitSlop={8}
          style={styles.close}
        >
          <Ionicons name="close" size={20} color={colors.textSecondary} />
        </Pressable>
      </View>
      {steps.map((s) => (
        <Pressable
          key={s.key}
          accessibilityRole="button"
          accessibilityState={{ checked: s.done }}
          accessibilityLabel={`${s.label}${s.done ? ', hecho' : ''}. ${s.help}`}
          disabled={s.done || s.key === 'task'}
          onPress={() => void go(s.key)}
          style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
        >
          <Ionicons
            name={s.done ? 'checkmark-circle' : 'ellipse-outline'}
            size={24}
            color={s.done ? colors.primary : colors.control}
          />
          <View style={{ flex: 1 }}>
            <Text
              style={[styles.label, s.done && styles.labelDone]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              {s.label}
            </Text>
            {!s.done && <Text style={styles.help}>{s.help}</Text>}
          </View>
          {!s.done && s.key !== 'task' && (
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          )}
        </Pressable>
      ))}
      {consent === null && (
        // Una fila más, no un bloque con botones (0.108, tablero 54, RV2 A).
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ayuda a mejorar Hogarín. Datos de uso anónimos, tú decides"
          onPress={() => setAskingUsage(true)}
          style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name="bar-chart-outline" size={22} color={colors.control} />
          <View style={{ flex: 1 }}>
            <Text style={styles.label} numberOfLines={1}>
              Ayuda a mejorar Hogarín
            </Text>
            <Text style={styles.help}>Datos de uso anónimos, tú decides</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
        </Pressable>
      )}
      <BottomSheet visible={askingUsage} onClose={() => setAskingUsage(false)}>
        <View style={{ gap: spacing.md }}>
          <Mascot size={56} expression="happy" />
          <Text style={styles.sheetTitle} accessibilityRole="header">
            ¿Ayudas a mejorar Hogarín?
          </Text>
          <Text style={styles.sheetBody}>
            Datos de uso anónimos: pantallas, acciones y errores, sin nombres ni tareas. Se borran a
            los 90 días y lo puedes quitar en Privacidad.
          </Text>
          <Button
            label="Sí, vale"
            onPress={() => {
              setAskingUsage(false);
              setUsageConsent(db, true);
            }}
          />
          <Button
            label="No, gracias"
            variant="secondary"
            onPress={() => {
              setAskingUsage(false);
              setUsageConsent(db, false);
            }}
          />
        </View>
      </BottomSheet>
      <BottomSheet visible={asking} onClose={() => setAsking(false)}>
        <View style={{ gap: spacing.md }}>
          <Mascot size={56} expression="happy" />
          <Text style={styles.sheetTitle} accessibilityRole="header">
            Te aviso solo de lo tuyo
          </Text>
          <Text style={styles.sheetBody}>
            Un aviso por la mañana con lo que toca hoy y, si quieres, otro por la tarde con lo que
            queda. Nunca publicidad. Las horas se cambian en Ajustes.
          </Text>
          <Button label="Activar avisos" onPress={() => void allow()} />
          <Button label="Ahora no" variant="secondary" onPress={() => setAsking(false)} />
        </View>
      </BottomSheet>
    </View>
  );
}

const CHEERS = [
  IS_WEB ? 'Tres cosas para empezar con buen pie.' : 'Cinco cosas para empezar con buen pie.',
  '¡Primera hecha! Vas muy bien.',
  'Ya llevas dos.',
  'Más de la mitad.',
  '¡Solo falta una!',
  '¡Completado!',
];

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingBottom: 4 },
  title: { fontSize: heading(16), fontFamily: fonts.heading, color: colors.ink },
  cheer: { fontSize: 12, color: colors.textSecondary },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    paddingVertical: 4,
  },
  label: { fontSize: 14, fontWeight: '700', color: colors.ink },
  labelDone: { color: colors.textSecondary, textDecorationLine: 'line-through' },
  help: { fontSize: 12, color: colors.textSecondary },
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.heroBg,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  doneText: { flex: 1, fontSize: 14, lineHeight: 20, color: colors.heroText },
  sheetTitle: { fontSize: heading(22), fontFamily: fonts.heading, color: colors.ink },
  sheetBody: { fontSize: 15, lineHeight: 22, color: colors.inkMuted },
});
