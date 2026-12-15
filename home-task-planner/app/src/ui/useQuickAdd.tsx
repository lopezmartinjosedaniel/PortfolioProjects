import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { db } from '@/db/client';
import { useHousehold } from '@/db/hooks';
import { createTask, deleteTask } from '@/db/repo';
import { toISODate } from '@/domain/dates';
import { quickWhenLabel } from '@/domain/quickAdd';
import { hapticDone } from '@/lib/haptics';

import type { QuickResult } from './QuickAdd';
import { Snackbar } from './Snackbar';

/**
 * Crear desde «Añadir tarea…» (HU4.7): intensidad media y sin pasos; el aviso deja deshacerlo.
 * «Más opciones» abre el formulario con lo entendido.
 */
export function useQuickAdd(rooms: { id: string; name: string }[]) {
  const { household } = useHousehold();
  const [done, setDone] = useState<{ id: string; message: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const add = (q: QuickResult) => {
    if (!household) return;
    const now = new Date();
    const today = toISODate(now);
    const id = createTask(db, {
      householdId: household.id,
      roomId: q.roomId,
      title: q.title,
      frequencyDays: q.frequencyDays,
      intensity: 2,
      oneOff: q.oneOff,
      date: q.date,
      recurrence: q.recurrence,
      today,
      now,
    });
    hapticDone();
    const room = rooms.find((r) => r.id === q.roomId)?.name ?? '';
    if (timer.current) clearTimeout(timer.current);
    setDone({ id, message: `«${q.title}» añadida · ${quickWhenLabel(q, today)} · ${room}` });
    timer.current = setTimeout(() => setDone(null), 5000);
  };

  const more = (q: QuickResult) =>
    router.push({
      pathname: '/tarea/nueva',
      params: {
        roomId: q.roomId,
        title: q.title,
        freq: String(q.frequencyDays),
        ...(q.recurrence ? { recurrence: q.recurrence } : {}),
        ...(q.oneOff ? { oneOff: '1' } : {}),
        ...(q.date ? { date: q.date } : {}),
      },
    });

  const snackbar = done ? (
    <Snackbar
      message={done.message}
      action="Deshacer"
      onAction={() => {
        deleteTask(db, done.id, new Date());
        setDone(null);
      }}
    />
  ) : null;

  return { add, more, snackbar };
}
