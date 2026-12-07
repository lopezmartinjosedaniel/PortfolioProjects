import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useHousehold } from '@/db/hooks';
import { addRoom } from '@/db/repo';
import { toISODate } from '@/domain/dates';
import { frequencyLabel } from '@/domain/schedule';
import { ROOM_TEMPLATES, roomTemplate, type RoomType } from '@/domain/templates';
import { Button, Chip, FieldLabel, TextField } from '@/ui/components';
import { colors, spacing } from '@/ui/theme';

export default function NuevaHabitacion() {
  const { household } = useHousehold();
  const [type, setType] = useState<RoomType>('dormitorio');
  const [name, setName] = useState(roomTemplate('dormitorio').name);
  const [withTemplate, setWithTemplate] = useState(true);
  if (!household) return null;
  const template = roomTemplate(type);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={{ gap: spacing.sm }}>
          <FieldLabel>Tipo</FieldLabel>
          <View style={styles.chips}>
            {ROOM_TEMPLATES.map((r) => (
              <Chip
                key={r.type}
                label={r.name}
                selected={type === r.type}
                onPress={() => {
                  setType(r.type);
                  setName(r.type === 'otra' ? '' : r.name);
                }}
              />
            ))}
          </View>
        </View>
        <TextField label="Nombre" value={name} onChangeText={setName} placeholder="Despacho" />
        {template.tasks.length > 0 && (
          <View style={{ gap: spacing.sm }}>
            <FieldLabel>Tareas de la plantilla</FieldLabel>
            <View style={styles.chips}>
              <Chip
                label="Añadirlas"
                selected={withTemplate}
                onPress={() => setWithTemplate(true)}
              />
              <Chip
                label="Empezar vacía"
                selected={!withTemplate}
                onPress={() => setWithTemplate(false)}
              />
            </View>
            {withTemplate &&
              template.tasks.map((t) => (
                <Text key={t.title} style={styles.task}>
                  • {t.title} · {frequencyLabel(t.frequencyDays)}
                </Text>
              ))}
          </View>
        )}
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label="Crear habitación"
          disabled={!name.trim()}
          onPress={() => {
            const now = new Date();
            addRoom(db, {
              householdId: household.id,
              type,
              name,
              withTemplate,
              today: toISODate(now),
              now,
            });
            router.back();
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, gap: spacing.xl },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  task: { fontSize: 14, color: colors.inkMuted },
  footer: {
    padding: spacing.xl,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
});
