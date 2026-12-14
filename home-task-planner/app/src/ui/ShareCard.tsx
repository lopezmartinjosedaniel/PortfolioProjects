import { Text, View } from 'react-native';

import { db } from '@/db/client';
import { useMembers } from '@/db/hooks';
import { completeTask } from '@/db/repo';
import { setAssignee, setTaskMode, type TaskMode } from '@/db/sharing';
import { toISODate } from '@/domain/dates';

import { Button, Card, Chip, FieldLabel } from './components';
import { colors, spacing } from './theme';
import { useCostPrompt } from './useCostPrompt';

type Props = {
  task: {
    id: string;
    title: string;
    mode: string;
    fixedMemberId: string | null;
    assignedMemberId: string | null;
  };
  doneToday: boolean;
  meId: string;
  onDone: () => void;
};

/** Reparto de una tarea en un hogar compartido (no se muestra con una sola persona). */
export function ShareCard({ task, doneToday, meId, onDone }: Props) {
  const people = useMembers();
  const cost = useCostPrompt();
  if (people.length < 2) return null;

  const mode = task.mode as TaskMode;
  const change = (next: TaskMode, fixed: string | null = null) => {
    const now = new Date();
    setTaskMode(db, task.id, next, fixed, toISODate(now), now);
  };
  const together = () =>
    cost.confirm(task, meId, (paid) => {
      const now = new Date();
      completeTask(db, {
        taskId: task.id,
        memberId: meId,
        today: toISODate(now),
        now,
        together: true,
        cost: paid,
      });
      onDone();
    });

  return (
    <Card style={{ gap: spacing.md }}>
      <FieldLabel>Reparto</FieldLabel>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <Chip label="Rotar" selected={mode === 'rotating'} onPress={() => change('rotating')} />
        {people.map((p) => (
          <Chip
            key={p.id}
            label={`Siempre ${p.name}`}
            selected={mode === 'fixed' && task.fixedMemberId === p.id}
            onPress={() => change('fixed', p.id)}
          />
        ))}
        <Chip label="Juntos" selected={mode === 'joint'} onPress={() => change('joint')} />
      </View>
      {mode !== 'joint' && (
        <>
          <Text style={{ fontSize: 13, color: colors.inkMuted }}>
            Le toca a (puedes cambiarlo; al hacerla vuelve a repartirse):
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {people.map((p) => (
              <Chip
                key={p.id}
                label={p.name}
                selected={task.assignedMemberId === p.id}
                onPress={() => setAssignee(db, task.id, p.id, new Date())}
              />
            ))}
          </View>
        </>
      )}
      {!doneToday && <Button label="La hicimos juntos" variant="secondary" onPress={together} />}
      {cost.sheet}
    </Card>
  );
}
