import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useTaskViews } from '@/db/hooks';
import { useToday } from '@/lib/useToday';
import { BulkBar } from '@/ui/BulkBar';
import { RoomTaskList } from '@/ui/RoomTaskList';
import { colors, spacing } from '@/ui/theme';

/** Elegir varias tareas de una habitación y cambiarlas de una vez (0.92, QB3). */
export default function Varias() {
  const { room } = useLocalSearchParams<{ room: string }>();
  const today = useToday();
  const { roomViews, views } = useTaskViews(today);
  const r = roomViews.find((x) => x.id === room);
  const [picked, setPicked] = useState<string[]>([]);
  if (!r) return null;
  const toggle = (id: string) =>
    setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: r.name }} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.help}>Toca las tareas que quieras cambiar.</Text>
        <RoomTaskList
          rooms={[r]}
          tasks={views}
          today={today}
          onOpen={toggle}
          onEdit={() => undefined}
          onAdd={(roomId) => router.push({ pathname: '/tarea/nueva', params: { roomId } })}
          selected={picked}
          onSelect={toggle}
        />
      </ScrollView>
      <BulkBar selected={picked} onDone={() => setPicked([])} onCancel={() => router.back()} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  help: { fontSize: 14, color: colors.textSecondary },
});
