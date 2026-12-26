import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { db } from '@/db/client';
import { addOfflineMember } from '@/db/offline';
import { syncSoon } from '@/sync/manager';
import { Button, Card, TextField } from '@/ui/components';
import { ErrorCard } from '@/ui/ErrorCard';
import { colors, spacing } from '@/ui/theme';

/** Añadir a alguien del hogar que no usa la app (espec. HU6.7). Solo admins. */
export default function PersonaSinMovil() {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const add = () => {
    try {
      addOfflineMember(db, name, new Date());
      syncSoon();
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Card style={{ gap: spacing.sm }}>
        <Text style={styles.help}>
          Para alguien que vive en casa pero no quiere usar la app. Entra en el reparto como los
          demás y tú (y los demás admins) ves y gestionas sus tareas: al marcar una de las suyas
          como hecha, cuenta para esa persona.
        </Text>
        <Text style={styles.help}>
          Si algún día quiere la app, en Hogar › Personas pulsa «Darle la app» junto a su nombre:
          con esa invitación entra como esa persona, con su historial.
        </Text>
      </Card>
      <TextField label="Nombre" value={name} onChangeText={setName} placeholder="Ej.: Abuela" />
      {error && <ErrorCard error={error} />}
      <Button label="Añadir al hogar" onPress={add} disabled={!name.trim()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  help: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
});
