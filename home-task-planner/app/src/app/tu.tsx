import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { DevicesCard } from '@/ui/DevicesCard';
import { ListGroup, ListRow } from '@/ui/ListGroup';
import { colors, spacing } from '@/ui/theme';

/**
 * Lo tuyo (0.96, HG1 A): lo que antes era el apartado «Tú» de Hogar. Se abre tocando tu fila en
 * Hogar › Personas; así Hogar solo tiene a las personas.
 */
export default function TuScreen() {
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <ListGroup>
        <ListRow
          icon="sunny-outline"
          label="Mi rutina y preferencias"
          onPress={() => router.push('/perfil')}
        />
        <ListRow
          icon="airplane-outline"
          label="Ausencias y vacaciones"
          onPress={() => router.push('/ausencias')}
        />
        <ListRow
          icon="bulb-outline"
          label="Sugerencias"
          onPress={() => router.push('/sugerencias')}
        />
      </ListGroup>
      <Text style={styles.help}>
        Tu rutina sirve para avisarte en buenos momentos; las ausencias, para no darte tareas cuando
        no estás.
      </Text>
      <DevicesCard />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  help: { fontSize: 12, lineHeight: 17, color: colors.textSecondary },
});
