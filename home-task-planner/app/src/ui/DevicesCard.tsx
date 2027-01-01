import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { toISODate } from '@/domain/dates';
import { canRemove, deviceLine, MAX_EXTRA_DEVICES } from '@/domain/devices';
import { listMyDevices, removeMyDevice } from '@/sync/manager';
import { syncConfigured, type Device } from '@/sync/supabase';

import { Card } from './components';
import { alertSheet } from './confirm';
import { colors, spacing } from './theme';

/**
 * Tus dispositivos (0.111, lienzo de UX 35, MD1 A): el móvil y la tablet como la misma persona.
 * Lista con «Quitar» y «Añadir otro dispositivo» con un QR de un solo uso.
 */
export function DevicesCard() {
  const [list, setList] = useState<Device[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!syncConfigured) return;
    listMyDevices()
      .then((l) => {
        setList(l);
        setError(null);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);
  useFocusEffect(load);

  if (!syncConfigured) return null;
  const today = toISODate(new Date());
  const thisIsMain = !!list?.some((d) => d.this && d.main);
  const extras = list?.filter((d) => !d.main).length ?? 0;

  const remove = (d: Device, title: string) =>
    alertSheet(
      `Quitar «${title}»`,
      d.main
        ? 'Ese dispositivo dejará de tener acceso al hogar y este pasará a ser el principal: el código de recuperación será el de este.'
        : 'Ese dispositivo dejará de tener acceso al hogar. Lo que marcaste desde él se queda.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Quitar',
          style: 'destructive',
          onPress: () =>
            void removeMyDevice(d)
              .then(load)
              .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e))),
        },
      ],
    );

  return (
    <Card style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">
        Tus dispositivos
      </Text>
      {list?.map((d) => {
        const line = deviceLine(d, today);
        return (
          <View key={d.id} style={styles.row}>
            <Ionicons
              name={d.main ? 'phone-portrait-outline' : 'tablet-landscape-outline'}
              size={22}
              color={colors.textSecondary}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>{line.title}</Text>
              <Text style={styles.sub}>{line.sub}</Text>
            </View>
            {canRemove(d, thisIsMain) && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Quitar ${line.title}`}
                onPress={() => remove(d, line.title)}
                hitSlop={8}
                style={styles.remove}
              >
                <Text style={styles.removeText}>Quitar</Text>
              </Pressable>
            )}
          </View>
        );
      })}
      {error && <Text style={styles.error}>{error}</Text>}
      {list && extras < MAX_EXTRA_DEVICES && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/dispositivo-nuevo')}
          style={styles.add}
        >
          <Ionicons name="add" size={20} color={colors.primaryDark} />
          <Text style={styles.addText}>Añadir otro dispositivo</Text>
        </Pressable>
      )}
      <Text style={styles.help}>
        Eres la misma persona en todos: lo que marques cuenta una vez y los avisos llegan a todos.
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  title: { fontSize: 15, fontWeight: '700', color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48 },
  label: { fontSize: 15, color: colors.ink },
  sub: { fontSize: 12, color: colors.textSecondary },
  remove: { paddingHorizontal: spacing.sm, paddingVertical: 6 },
  removeText: { fontSize: 14, fontWeight: '600', color: colors.danger },
  add: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  addText: { fontSize: 15, fontWeight: '700', color: colors.primaryDark },
  help: { fontSize: 12, lineHeight: 17, color: colors.textSecondary },
  error: { fontSize: 13, color: colors.danger },
});
