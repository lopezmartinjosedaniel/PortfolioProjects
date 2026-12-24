import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { db } from '@/db/client';
import { setLocal } from '@/db/personalRepo';
import { createHousehold } from '@/db/repo';
import { toISODate } from '@/domain/dates';
import { TOUR_KEY } from '@/domain/tour';
import { ROOM_TEMPLATES, type RoomType } from '@/domain/templates';
import { Button, Chip, FieldLabel, TextField } from '@/ui/components';
import { colors, fonts, spacing, heading } from '@/ui/theme';

const DEFAULT_ROOMS: RoomType[] = ['cocina', 'bano', 'salon', 'dormitorio', 'lavadero'];

export default function Bienvenida() {
  const [home, setHome] = useState('Nuestra casa');
  const [name, setName] = useState('');
  const [selected, setSelected] = useState<RoomType[]>(DEFAULT_ROOMS);

  const toggle = (type: RoomType) =>
    setSelected((s) => (s.includes(type) ? s.filter((t) => t !== type) : [...s, type]));

  const taskCount = ROOM_TEMPLATES.filter((r) => selected.includes(r.type)).reduce(
    (n, r) => n + r.tasks.length,
    0,
  );
  const canCreate = home.trim().length > 0 && name.trim().length > 0;

  const create = () => {
    const now = new Date();
    createHousehold(db, {
      name: home,
      myName: name,
      roomTypes: selected,
      today: toISODate(now),
      now,
    });
    // Directo a Hoy con el tutorial (aunque ya se viera con otro hogar); los horarios, allí.
    setLocal(db, TOUR_KEY, null);
    router.replace({ pathname: '/', params: { tour: 'nuevo' } });
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.kicker}>Bienvenida</Text>
        <Text accessibilityRole="header" style={styles.title}>
          Vamos a preparar tu hogar
        </Text>
        <Text style={styles.body}>
          Sin cuentas ni contraseñas. Si ya tienes una invitación o un código de recuperación,
          abajo.
        </Text>

        <TextField label="Nombre del hogar" value={home} onChangeText={setHome} />
        <TextField
          label="Tu nombre"
          value={name}
          onChangeText={setName}
          placeholder="Por ejemplo, Ana"
        />

        <View style={{ gap: spacing.sm }}>
          <FieldLabel>Habitaciones de la casa</FieldLabel>
          <View style={styles.chips}>
            {ROOM_TEMPLATES.filter((r) => r.type !== 'otra').map((r) => (
              <Chip
                key={r.type}
                label={r.name}
                selected={selected.includes(r.type)}
                onPress={() => toggle(r.type)}
              />
            ))}
          </View>
          <Text style={styles.hint}>
            Añadiremos {taskCount} tareas habituales con su frecuencia. Podrás cambiarlas o
            borrarlas.
          </Text>
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <Button label="Crear mi hogar" onPress={create} disabled={!canCreate} />
        <Button
          label="Me han invitado a un hogar"
          variant="secondary"
          onPress={() => router.push('/unirse')}
        />
        <Button
          label="Recuperar mi hogar"
          variant="secondary"
          onPress={() => router.push('/recuperar')}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, gap: spacing.xl },
  kicker: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  title: {
    fontSize: heading(28),
    fontFamily: fonts.heading,
    color: colors.ink,
    marginTop: -spacing.md,
  },
  body: { fontSize: 15, color: colors.inkMuted, marginTop: -spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  hint: { fontSize: 13, color: colors.textSecondary },
  footer: {
    padding: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
});
