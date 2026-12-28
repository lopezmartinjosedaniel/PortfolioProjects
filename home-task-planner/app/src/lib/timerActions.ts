import { eq } from 'drizzle-orm';
import { router } from 'expo-router';
import { Alert } from 'react-native';

import { db } from '@/db/client';
import { getActiveTimer, startTimer } from '@/db/habitsRepo';
import { tasks } from '@/db/schema';
import { ensureNotificationPermission } from '@/notifications/setup';

/**
 * Empieza a cronometrar una tarea y abre el temporizador.
 * Si ya hay otro en marcha, pregunta antes de descartarlo.
 */
export function beginTimer(taskId: string, memberId: string) {
  const go = () => {
    startTimer(db, { memberId, taskId, now: new Date() });
    // La notificación fija necesita permiso; el temporizador funciona igual sin él.
    ensureNotificationPermission().catch(() => undefined);
    router.push('/temporizador');
  };
  const current = getActiveTimer(db);
  if (!current) return go();
  if (current.taskId === taskId) return router.push('/temporizador');
  const other = db.select().from(tasks).where(eq(tasks.id, current.taskId)).get();
  Alert.alert(
    'Ya hay un temporizador',
    `Estás cronometrando «${other?.title ?? 'otra tarea'}». ¿Descartarlo y empezar este?`,
    [
      { text: 'Ver el actual', onPress: () => router.push('/temporizador') },
      { text: 'Descartar y empezar', style: 'destructive', onPress: go },
    ],
  );
}
