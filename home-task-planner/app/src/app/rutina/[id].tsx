import { router, useLocalSearchParams } from 'expo-router';
import {} from 'react-native';

import { db } from '@/db/client';
import { deleteRoutine, updateRoutine } from '@/db/habitsRepo';
import { useMe, useRoutineViews, useTaskViews } from '@/db/hooks';
import { useToday } from '@/lib/useToday';
import { ensureNotificationPermission } from '@/notifications/setup';
import { Button } from '@/ui/components';
import { RoutineForm } from '@/ui/RoutineForm';
import { alertSheet } from '@/ui/confirm';

export default function EditarRutina() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const today = useToday();
  const me = useMe();
  const { views } = useTaskViews(today);
  const routine = useRoutineViews(today, views).find((r) => r.id === id);
  if (!routine || !me) return null;

  const remove = () =>
    alertSheet('Eliminar rutina', `¿Eliminar «${routine.name}»? Las tareas no se borran.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => {
          deleteRoutine(db, routine.id, new Date());
          router.back();
        },
      },
    ]);

  return (
    <RoutineForm
      key={routine.id}
      initial={{
        name: routine.name,
        timeMinutes: routine.timeMinutes,
        daysMask: routine.daysMask,
        ownerMemberId: routine.ownerMemberId,
        taskIds: routine.tasks.map((t) => t.id),
      }}
      tasks={views}
      meId={me.id}
      submitLabel="Guardar cambios"
      onSubmit={(v) => {
        updateRoutine(db, routine.id, v, new Date());
        if (v.timeMinutes !== null) ensureNotificationPermission().catch(() => undefined);
        router.back();
      }}
      extra={
        <>
          <Button
            label={routine.enabled ? 'Desactivar rutina' : 'Activar rutina'}
            variant="secondary"
            onPress={() => {
              updateRoutine(db, routine.id, { enabled: !routine.enabled }, new Date());
              router.back();
            }}
          />
          <Button label="Eliminar rutina" variant="danger" onPress={remove} />
        </>
      }
    />
  );
}
