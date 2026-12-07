import { router } from 'expo-router';

import { db } from '@/db/client';
import { createRoutine } from '@/db/habitsRepo';
import { useHousehold, useMe, useTaskViews } from '@/db/hooks';
import { WEEKDAYS_MASK } from '@/domain/time';
import { useToday } from '@/lib/useToday';
import { ensureNotificationPermission } from '@/notifications/setup';
import { RoutineForm } from '@/ui/RoutineForm';

export default function NuevaRutina() {
  const { household } = useHousehold();
  const me = useMe();
  const { views } = useTaskViews(useToday());
  if (!household || !me) return null;

  return (
    <RoutineForm
      initial={{
        name: '',
        timeMinutes: 21 * 60,
        daysMask: WEEKDAYS_MASK,
        ownerMemberId: me.id,
        taskIds: [],
      }}
      tasks={views}
      meId={me.id}
      submitLabel="Crear rutina"
      onSubmit={(v) => {
        createRoutine(db, household.id, v, new Date());
        if (v.timeMinutes !== null) ensureNotificationPermission().catch(() => undefined);
        router.back();
      }}
    />
  );
}
