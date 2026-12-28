import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import {
  useGroupLink,
  useLocalSetting,
  useMascotOn,
  useMe,
  useMembers,
  useRooms,
  useStepProgress,
  useTaskViews,
} from '@/db/hooks';
import { DENSITY_KEY, parseDensity } from '@/domain/density';
import { hapticUndo } from '@/lib/haptics';
import { useCompleting } from '@/ui/useCompleting';
import { completeTask, deleteRoom, renameRoom, undoCompletion } from '@/db/repo';
import { inRoom } from '@/db/views';
import { formatRelativeDay } from '@/domain/dates';
import { urgentSummary, urgentTasks } from '@/domain/urgentRun';
import { useToday } from '@/lib/useToday';
import { Button, Card, EmptyState, ProgressBar, SectionTitle, TextField } from '@/ui/components';
import { GroupShareSheet } from '@/ui/GroupChat';
import { useChainGuard } from '@/ui/ChainSheet';
import { chainTag } from '@/domain/chainWarning';
import { TaskRow } from '@/ui/TaskRow';
import { duplicateLookup } from '@/domain/duplicates';
import { QuickAdd } from '@/ui/QuickAdd';
import { useQuickAdd } from '@/ui/useQuickAdd';
import { useCostPrompt } from '@/ui/useCostPrompt';
import { colors, fonts, spacing, heading } from '@/ui/theme';
import { alertSheet } from '@/ui/confirm';
import { restoreRoom } from '@/db/trash';
import { showUndo } from '@/ui/undoToast';

/**
 * Una habitación: su progreso y sus tareas. Es la pantalla `habitacion/[id]` y, en pantallas
 * anchas (0.91, PA1), el panel de la derecha de Casa: entonces lleva el título dentro, `onClose`
 * hace de «volver» y las tareas se abren con `onOpenTask`.
 */
export function RoomDetail({
  id,
  embedded = false,
  onClose,
  onOpenTask,
}: {
  id: string;
  embedded?: boolean;
  onClose?: () => void;
  onOpenTask?: (taskId: string) => void;
}) {
  // Tamaño de las filas, el mismo que en Hoy (0.77, DE7).
  const density = parseDensity(useLocalSetting(DENSITY_KEY));
  const comfy = density === 'comoda';
  const today = useToday();
  const me = useMe();
  const progress = useStepProgress();
  const { views, roomViews } = useTaskViews(today);
  const room = roomViews.find((r) => r.id === id);
  const [editing, setEditing] = useState(false);
  const cost = useCostPrompt();
  const completing = useCompleting();
  const mascot = useMascotOn();
  const [name, setName] = useState('');
  const rooms = useRooms();
  const quick = useQuickAdd(rooms);
  // «Enviar al grupo…» (0.79), solo en un hogar compartido.
  const shared = useMembers().length > 1;
  const group = useGroupLink();
  const [sharing, setSharing] = useState<string | null>(null);
  const chain = useChainGuard(views);
  if (!room) return null;

  const own = views
    .filter((v) => inRoom(v, room.id))
    .sort(
      (a, b) => Number(!!a.doneTodayId) - Number(!!b.doneTodayId) || a.due.localeCompare(b.due),
    );

  const urgent = urgentTasks(views, room.id);

  const remove = () =>
    alertSheet(
      'Eliminar habitación',
      `¿Eliminar «${room.name}» y sus ${room.taskCount} tareas? Puedes recuperarla durante 30 días.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            deleteRoom(db, room.id, new Date());
            if (onClose) onClose();
            else router.back();
            showUndo(`Eliminada «${room.name}»`, () => restoreRoom(db, room.id, new Date()));
          },
        },
      ],
    );

  return (
    <>
      {!embedded && <Stack.Screen options={{ title: room.name }} />}
      <ScrollView contentContainerStyle={styles.content}>
        {embedded && (
          <Text accessibilityRole="header" style={styles.paneTitle}>
            {room.name}
          </Text>
        )}
        <Card style={{ gap: spacing.sm }}>
          <Text style={styles.pct}>{Math.round(room.progress * 100)}%</Text>
          <ProgressBar value={room.progress} />
          <Text style={styles.muted}>
            {room.due === 0
              ? `${room.taskCount} tareas · nada vencido ni para hoy`
              : `Hoy: ${room.doneToday} de ${room.due} hechas (vencidas y de hoy) · ${room.taskCount} tareas`}
          </Text>
          {urgent.length > 0 && (
            <Button
              label={`Hacer lo urgente · ${urgentSummary(urgent)}`}
              onPress={() =>
                router.push({ pathname: '/habitacion/urgente', params: { id: room.id } })
              }
            />
          )}
        </Card>

        <View style={{ gap: spacing.sm }}>
          <SectionTitle>Tareas</SectionTitle>
          <QuickAdd
            rooms={rooms}
            defaultRoomId={room.id}
            today={today}
            onAdd={quick.add}
            onMore={quick.more}
            duplicateOf={(title, roomId) => duplicateLookup(views)(title, [roomId])}
          />
          {own.length === 0 && (
            <EmptyState
              mascot={mascot ? 'thinking' : null}
              title="Sin tareas"
              body="Esta habitación aún no tiene tareas."
              actions={[
                {
                  label: 'Añadir tarea',
                  onPress: () =>
                    router.push({ pathname: '/tarea/nueva', params: { roomId: room.id } }),
                },
              ]}
            />
          )}
          {own.map((t) => (
            <View key={t.id} style={{ gap: 2 }}>
              <TaskRow
                task={t}
                onToggle={() => {
                  if (t.doneTodayId) {
                    hapticUndo();
                    undoCompletion(db, t.doneTodayId, new Date());
                  } else if (me) {
                    const run = () =>
                      completing.complete(t.id, () =>
                        cost.confirm(t, me.id, (paid) =>
                          completeTask(db, {
                            taskId: t.id,
                            memberId: me.id,
                            today,
                            now: new Date(),
                            cost: paid,
                          }),
                        ),
                      );
                    // Encadenada cuya anterior no se ha hecho (0.80): pregunta antes.
                    chain.guard(t, run, (previous) => {
                      completeTask(db, {
                        taskId: previous.id,
                        memberId: me.id,
                        today,
                        now: new Date(),
                      });
                      run();
                    });
                  }
                }}
                onOpen={() =>
                  onOpenTask
                    ? onOpenTask(t.id)
                    : router.push({ pathname: '/tarea/[id]', params: { id: t.id } })
                }
                onShare={shared ? () => setSharing(t.title) : undefined}
                chain={chainTag(t, views)}
                steps={progress.get(t.id)}
                completing={completing.completingId === t.id}
                density={density}
                note={
                  !comfy && !t.doneTodayId && t.status === 'upcoming' && !t.waiting
                    ? `Toca ${formatRelativeDay(t.due, today)}`
                    : null
                }
              />
              {comfy && !t.doneTodayId && t.status === 'upcoming' && !t.waiting && (
                <Text style={styles.due}>Toca {formatRelativeDay(t.due, today)}</Text>
              )}
            </View>
          ))}
        </View>

        <Button
          label="+ Nueva tarea aquí"
          variant="secondary"
          onPress={() => router.push({ pathname: '/tarea/nueva', params: { roomId: room.id } })}
        />
        {/* Cambiar varias a la vez (0.92, QB3). */}
        {own.length > 1 && (
          <Button
            label="Elegir varias tareas"
            variant="secondary"
            onPress={() => router.push({ pathname: '/varias', params: { room: room.id } })}
          />
        )}

        {editing ? (
          <View style={{ gap: spacing.sm }}>
            <TextField label="Nombre de la habitación" value={name} onChangeText={setName} />
            <Button
              label="Guardar nombre"
              disabled={!name.trim()}
              onPress={() => {
                renameRoom(db, room.id, name, new Date());
                setEditing(false);
              }}
            />
          </View>
        ) : (
          <Button
            label="Renombrar"
            variant="secondary"
            onPress={() => {
              setName(room.name);
              setEditing(true);
            }}
          />
        )}
        <Button label="Eliminar habitación" variant="danger" onPress={remove} />
      </ScrollView>
      {quick.snackbar}
      {cost.sheet}
      <GroupShareSheet title={sharing} link={group} onClose={() => setSharing(null)} />
      {chain.element}
    </>
  );
}

const styles = StyleSheet.create({
  paneTitle: { fontSize: heading(24), fontFamily: fonts.heading, color: colors.ink },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl * 2, gap: spacing.md },
  pct: { fontSize: heading(30), fontFamily: fonts.heading, color: colors.ink },
  muted: { fontSize: 13, color: colors.textSecondary },
  due: { fontSize: 12, color: colors.textSecondary, paddingLeft: 14 },
});
