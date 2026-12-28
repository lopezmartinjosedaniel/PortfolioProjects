import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useMascotOn } from '@/db/hooks';

import { EmptyState } from './components';
import { RoomDetail } from './RoomDetail';
import { TaskDetail } from './TaskDetail';
import { colors, spacing } from './theme';

/** Panel de la derecha (0.91, PA1): la ficha de la tarea elegida, o qué hacer si no hay ninguna. */
export function TaskPane({ id, onClose }: { id: string | null; onClose: () => void }) {
  const mascot = useMascotOn();
  if (!id) {
    return (
      <ScrollView contentContainerStyle={styles.empty}>
        <EmptyState
          mascot={mascot ? 'happy' : null}
          title="Elige una tarea"
          body="Su ficha sale aquí: marcarla, cronometrarla, aplazarla o ver sus pasos."
        />
      </ScrollView>
    );
  }
  return <TaskDetail key={id} id={id} embedded onClose={onClose} />;
}

/** Lo elegido en Casa (0.91, PA1): una habitación, una tarea, o una tarea de una habitación. */
export type CasaSelection = { room: string | null; task: string | null };

export function CasaPane({
  sel,
  onChange,
}: {
  sel: CasaSelection;
  onChange: (next: CasaSelection) => void;
}) {
  const mascot = useMascotOn();
  if (sel.task) {
    const fromRoom = sel.room;
    return (
      <View style={{ flex: 1 }}>
        {fromRoom && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Volver a la habitación"
            onPress={() => onChange({ room: fromRoom, task: null })}
            style={styles.back}
          >
            <Ionicons name="arrow-back" size={18} color={colors.primary} />
            <Text style={styles.backText}>Habitación</Text>
          </Pressable>
        )}
        <TaskDetail
          key={sel.task}
          id={sel.task}
          embedded
          onClose={() => onChange({ room: fromRoom, task: null })}
        />
      </View>
    );
  }
  if (sel.room) {
    return (
      <RoomDetail
        key={sel.room}
        id={sel.room}
        embedded
        onClose={() => onChange({ room: null, task: null })}
        onOpenTask={(task) => onChange({ room: sel.room, task })}
      />
    );
  }
  return (
    <ScrollView contentContainerStyle={styles.empty}>
      <EmptyState
        mascot={mascot ? 'happy' : null}
        title="Elige una habitación"
        body="Sus tareas y su progreso salen aquí."
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  empty: { padding: spacing.lg },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  backText: { fontSize: 15, fontWeight: '700', color: colors.primary },
});
