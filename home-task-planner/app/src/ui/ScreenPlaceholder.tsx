import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radius, spacing } from './theme';

type Props = {
  title: string;
  subtitle: string;
  phase: number;
  features: string[];
};

/** Pantalla provisional mientras se implementa cada fase. */
export function ScreenPlaceholder({ title, subtitle, phase, features }: Props) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.container}>
        <Text style={styles.subtitle}>{subtitle}</Text>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <View style={styles.card}>
          <Text style={styles.badge}>Llega en la fase {phase}</Text>
          {features.map((feature) => (
            <Text key={feature} style={styles.feature}>
              • {feature}
            </Text>
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.xl, gap: spacing.md },
  subtitle: { fontSize: 13, color: colors.textSecondary },
  title: { fontSize: 30, fontWeight: '700', color: colors.ink },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primarySoft,
    color: colors.primaryDark,
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  feature: { fontSize: 15, color: colors.inkMuted, lineHeight: 22 },
});
