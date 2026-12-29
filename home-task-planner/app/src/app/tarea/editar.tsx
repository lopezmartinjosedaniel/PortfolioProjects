import { eq } from 'drizzle-orm';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { db } from '@/db/client';
import { useMembers, useRooms, useTaskSteps, useTaskViews } from '@/db/hooks';
import { deleteTask, setTaskMinutes, setTaskSeason, updateTask } from '@/db/repo';
import { formatSeason, parseSeason } from '@/domain/season';
import { restoreTask } from '@/db/trash';
import { showUndo } from '@/ui/undoToast';
import { setAssignee, setTaskEligible, setTaskMode } from '@/db/sharing';
import { parseEligible } from '@/domain/eligible';
import { setTaskSteps } from '@/db/steps';
import { tasks } from '@/db/schema';
import { chainOptionsFor } from '@/domain/chains';
import { isDayPart } from '@/domain/dayPart';
import { duplicateLookup } from '@/domain/duplicates';
import { useToday } from '@/lib/useToday';
import { Button } from '@/ui/components';
import { ShareEditor, shareChanges, type ShareMode, type ShareValue } from '@/ui/ShareEditor';
import { TaskForm } from '@/ui/TaskForm';
import { alertSheet } from '@/ui/confirm';

/** Formulario de una tarea (0.31: antes era también su ficha; ahora la ficha es `tarea/[id]`). */
export default function EditarTarea() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const today = useToday();
  const rooms = useRooms();
  const { views } = useTaskViews(today);
  const view = views.find((v) => v.id === id);
  const steps = useTaskSteps(id);
  const people = useMembers();
  const row = db.select().from(tasks).where(eq(tasks.id, id)).get();
  // El reparto (0.45) se edita aquí y se guarda con lo demás.
  const savedShare: ShareValue | null = row
    ? {
        mode: row.mode as ShareMode,
        fixedMemberId: row.fixedMemberId,
        assignedMemberId: row.assignedMemberId,
        eligible: parseEligible(row.eligibleMemberIds) ?? undefined,
      }
    : null;
  const [share, setShare] = useState<ShareValue | null>(savedShare);
  if (!row || row.deletedAt || rooms.length === 0 || !savedShare) return null;

  const remove = () =>
    alertSheet(
      'Eliminar tarea',
      `¿Eliminar «${row.title}»? Su historial se conserva y la puedes recuperar durante 30 días.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            const undo = deleteTask(db, row.id, new Date());
            router.back();
            // 0.92 (QB2): se puede deshacer al momento y recuperar en 30 días.
            showUndo(`Eliminada «${row.title}»`, () =>
              restoreTask(db, row.id, new Date(), undo.chained),
            );
          },
        },
      ],
    );

  return (
    <TaskForm
      initial={{
        title: row.title,
        roomId: row.roomId,
        frequencyDays: row.frequencyDays,
        intensity: row.intensity as 1 | 2 | 3,
        oneOff: row.oneOff === true,
        date: row.oneOff ? row.pinnedDate : null,
        afterTaskId: view?.afterTaskId ?? null,
        afterDays: view?.afterTaskId ? view.afterDays : 1,
        recurrence: row.recurrence ?? null,
        dayPart: isDayPart(row.dayPart) ? row.dayPart : null,
        wholeHouse: row.wholeHouse === true,
        steps: steps.map((st) => ({ id: st.id, title: st.title })),
        minutes: view?.estMinutes ?? row.estMinutes,
        season: parseSeason(row.season),
      }}
      rooms={rooms}
      chainOptions={chainOptionsFor(views, row.id)}
      duplicateOf={duplicateLookup(views, row.id)}
      submitLabel="Guardar cambios"
      onSubmit={({
        date,
        afterTaskId,
        afterDays,
        recurrence,
        steps: drafts,
        minutes,
        season,
        ...rest
      }) => {
        // La fecha solo se toca si cambia (cambiarla quita el aplazamiento).
        const changed = rest.oneOff && date !== (row.oneOff ? row.pinnedDate : null);
        // La cadena, igual: solo si cambia la tarea anterior o la espera.
        const before = view?.afterTaskId ?? null;
        const chainChanged =
          afterTaskId !== before || (afterTaskId !== null && afterDays !== view?.afterDays);
        const after = afterTaskId ? { taskId: afterTaskId, days: afterDays } : null;
        updateTask(
          db,
          row.id,
          {
            ...rest,
            ...(changed ? { date } : {}),
            ...(chainChanged ? { after } : {}),
            // Los días concretos, solo si cambian (cambiarlos quita el aplazamiento).
            ...(recurrence !== (row.recurrence ?? null) ? { recurrence } : {}),
          },
          new Date(),
        );
        setTaskSteps(db, row.id, drafts, new Date());
        // Temporada (0.94, QC1), solo si cambia.
        if (
          season !== undefined &&
          formatSeason(season) !== formatSeason(parseSeason(row.season))
        ) {
          setTaskSeason(db, row.id, season, new Date());
        }
        // Duración a mano (0.93), solo si cambia: vale hasta que se cronometre.
        if (minutes !== undefined && minutes !== (view?.estMinutes ?? row.estMinutes)) {
          setTaskMinutes(db, row.id, minutes, new Date());
        }
        if (share) {
          const save = shareChanges(
            savedShare,
            share,
            people.map((p) => p.id),
          );
          const now = new Date();
          if (save.eligible) setTaskEligible(db, row.id, save.eligible.value, today, now);
          if (save.mode) {
            setTaskMode(db, row.id, share.mode, share.fixedMemberId, today, now);
          }
          if (save.assignee) setAssignee(db, row.id, save.assignee, now);
        }
        router.back();
      }}
      extra={
        <>
          {share && <ShareEditor people={people} value={share} onChange={setShare} />}
          <Button label="Eliminar tarea" variant="danger" onPress={remove} />
        </>
      }
    />
  );
}
