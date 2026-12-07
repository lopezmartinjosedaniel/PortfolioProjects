import { eq } from 'drizzle-orm';
import { router, useLocalSearchParams } from 'expo-router';
import { Alert, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useRooms, useTaskViews } from '@/db/hooks';
import { deleteTask, updateTask } from '@/db/repo';
import { tasks } from '@/db/schema';
import { formatRelativeDay } from '@/domain/dates';
import { useToday } from '@/lib/useToday';
import { Button } from '@/ui/components';
import { TaskForm } from '@/ui/TaskForm';
import { colors, spacing } from '@/ui/theme';

export default function EditarTarea() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const today = useToday();
  const rooms = useRooms();
  const { views } = useTaskViews(today);
  const view = views.find((v) => v.id === id);
  const row = db.select().from(tasks).where(eq(tasks.id, id)).get();
  if (!row || row.deletedAt || rooms.length === 0) return null;

  const remove = () =>
    Alert.alert('Eliminar tarea', `¿Eliminar «${row.title}»? Su historial se conserva.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => {
          deleteTask(db, row.id, new Date());
          router.back();
        },
      },
    ]);

  return (
    <TaskForm
      initial={{
        title: row.title,
        roomId: row.roomId,
        frequencyDays: row.frequencyDays,
        intensity: row.intensity as 1 | 2 | 3,
      }}
      rooms={rooms}
      submitLabel="Guardar cambios"
      onSubmit={(v) => {
        updateTask(db, row.id, v, new Date());
        router.back();
      }}
      extra={
        <View style={{ gap: spacing.md }}>
          {view && (
            <Text style={{ fontSize: 13, color: colors.inkMuted }}>
              {view.lastDone
                ? `Última vez: ${formatRelativeDay(view.lastDone, today)}. `
                : 'Aún no se ha hecho. '}
              {`Próxima: ${formatRelativeDay(view.due, today)}.`}
            </Text>
          )}
          <Button label="Eliminar tarea" variant="danger" onPress={remove} />
        </View>
      }
    />
  );
}
