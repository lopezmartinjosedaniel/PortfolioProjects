import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';

import { guideVideoUrl, type TaskGuide } from '@/domain/taskGuides';

import { BottomSheet } from './BottomSheet';
import { Button } from './components';
import { alertSheet } from './confirm';
import { colors, fonts, heading, radius, spacing } from './theme';

/**
 * La guía de una tarea (0.105, lienzo 45: TG2 A + C, TG4 A): qué hace falta, los pasos, un truco,
 * el aviso de seguridad, copiarla como pasos de la tarea y buscar un vídeo fuera de la app.
 */
export function GuideSheet({
  visible,
  guide,
  hasSteps,
  onUseAsSteps,
  onClose,
}: {
  visible: boolean;
  guide: TaskGuide;
  /** La tarea ya tiene pasos: copiar la guía los sustituye, así que se pregunta antes. */
  hasSteps?: boolean;
  /** Sin tarea (apartado «Cómo se hace»), no se ofrece copiar como pasos. */
  onUseAsSteps?: () => void;
  onClose: () => void;
}) {
  const useAsSteps = () => {
    if (!onUseAsSteps) return;
    if (!hasSteps) return onUseAsSteps();
    alertSheet(
      '¿Cambiar los pasos?',
      'La tarea ya tiene pasos: se sustituyen por los de la guía.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Cambiarlos', onPress: onUseAsSteps },
      ],
    );
  };
  const video = () => {
    alertSheet('Abrir YouTube', 'El vídeo se busca en YouTube, fuera de Hogarín.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Abrir', onPress: () => Linking.openURL(guideVideoUrl(guide)).catch(() => {}) },
    ]);
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} style={styles.sheet}>
      <Text style={styles.kicker}>¿Cómo se hace?</Text>
      <Text accessibilityRole="header" style={styles.title}>
        {guide.title}
      </Text>
      <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: spacing.sm }}>
        <Text style={styles.section}>Qué necesitas</Text>
        <Text style={styles.body}>{guide.needs}</Text>
        <Text style={styles.section}>Pasos</Text>
        {guide.steps.map((s, i) => (
          <View key={i} style={styles.step}>
            <View style={styles.num}>
              <Text style={styles.numText}>{i + 1}</Text>
            </View>
            <Text style={[styles.body, { flex: 1 }]}>{s}</Text>
          </View>
        ))}
        {guide.tip ? <Text style={styles.body}>💡 {guide.tip}</Text> : null}
        {guide.safety ? (
          <View accessibilityRole="alert" style={styles.safety}>
            <Text style={styles.safetyText}>⚠ {guide.safety}</Text>
          </View>
        ) : null}
      </ScrollView>
      {onUseAsSteps && (
        <Button label="Usar como pasos de esta tarea" variant="secondary" onPress={useAsSteps} />
      )}
      <Button label="Buscar un vídeo en YouTube ↗" variant="secondary" onPress={video} />
      <Text style={styles.small}>Guía escrita por Hogarín. El vídeo se abre fuera de la app.</Text>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: spacing.sm },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.primary,
  },
  title: { fontSize: heading(22), fontFamily: fonts.heading, color: colors.ink },
  section: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  body: { fontSize: 15, lineHeight: 21, color: colors.ink },
  step: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  num: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  numText: { fontSize: 12, fontWeight: '700', color: colors.onAccent },
  safety: { backgroundColor: colors.dangerSoft, borderRadius: radius.md, padding: spacing.md },
  safetyText: { fontSize: 14, lineHeight: 20, color: colors.dangerText },
  small: { fontSize: 12, color: colors.textSecondary, textAlign: 'center' },
});
