import { router } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { useToday } from '@/lib/useToday';
import { AchievementBadges } from '@/ui/AchievementBadges';
import { SectionTitle } from '@/ui/components';
import { ListGroup, ListRow } from '@/ui/ListGroup';
import { spacing } from '@/ui/theme';

/**
 * Progreso (0.96, HG3 A): resúmenes, estadísticas y logros del hogar, que antes estaban en
 * Hogar. Se abre desde el trofeo de la cabecera de Hoy y desde «Ver los logros».
 */
export default function ProgresoScreen() {
  const today = useToday();
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <ListGroup>
        <ListRow
          icon="calendar-outline"
          label="Resumen semanal"
          onPress={() => router.push('/resumen')}
        />
        <ListRow
          icon="calendar-number-outline"
          label="Resumen del mes"
          onPress={() => router.push('/resumen-mes')}
        />
        <ListRow
          icon="stats-chart-outline"
          label="Estadísticas"
          onPress={() => router.push('/estadisticas')}
        />
      </ListGroup>
      <SectionTitle>Logros del hogar</SectionTitle>
      <AchievementBadges today={today} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: 60, gap: spacing.md },
});
