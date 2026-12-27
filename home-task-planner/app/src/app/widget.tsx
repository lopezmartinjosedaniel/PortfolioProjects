import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { and, eq, isNull } from 'drizzle-orm';

import { db } from '@/db/client';
import { getMe } from '@/db/repo';
import { tasks } from '@/db/schema';
import { openBring } from '@/lib/bring';
import { beginTimer } from '@/lib/timerActions';
import { colors } from '@/ui/theme';

/**
 * Destino de los botones del widget (`hogarin://widget?action=…&task=…`): vuelve a Hoy y hace
 * lo mismo que el botón equivalente de la fila.
 */
export default function WidgetLink() {
  const { action, task } = useLocalSearchParams<{ action?: string; task?: string }>();

  useEffect(() => {
    // Cualquier app puede abrir hogarin://widget (0.64): solo se actúa sobre tareas que existen.
    const known =
      typeof task === 'string' &&
      db
        .select({ id: tasks.id })
        .from(tasks)
        .where(and(eq(tasks.id, task), isNull(tasks.deletedAt)))
        .get() !== undefined;
    if (!known) {
      router.replace('/');
      if (action === 'bring') void openBring();
      return;
    }
    if (action === 'postpone' && task) {
      router.replace({ pathname: '/', params: { postpone: task } });
      return;
    }
    if (action === 'chain' && task) {
      router.replace({ pathname: '/', params: { encadenada: task } });
      return;
    }
    if (action === 'cost' && task) {
      router.replace({ pathname: '/', params: { coste: task } });
      return;
    }
    router.replace('/');
    const me = getMe(db);
    if (action === 'timer' && task && me) beginTimer(task, me.id);
    if (action === 'bring') void openBring();
  }, [action, task]);

  return <View style={{ flex: 1, backgroundColor: colors.background }} />;
}
