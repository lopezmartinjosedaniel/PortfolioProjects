import { Text } from 'react-native';

import { db } from '@/db/client';
import { useMembers } from '@/db/hooks';
import { completeTask } from '@/db/repo';
import { toISODate } from '@/domain/dates';

import { Button, Card } from './components';
import { colors, spacing } from './theme';
import { useCostPrompt } from './useCostPrompt';

type Props = {
  task: { id: string; title: string };
  doneToday: boolean;
  meId: string;
  onDone: () => void;
  /** Pregunta antes si es una encadenada que espera (0.82): `go` marca; `withPrevious`, las dos. */
  guard?: (go: () => void) => void;
};

/**
 * Reparto en la ficha de una tarea (la que se abre desde Hoy). Desde 0.45 aquí solo se
 * confirma quién la hizo («La hicimos juntos»); el reparto se cambia en «Editar la tarea»
 * (`ShareEditor`). No se muestra con una sola persona.
 */
export function ShareCard({ task, doneToday, meId, onDone, guard }: Props) {
  const people = useMembers();
  const cost = useCostPrompt();
  if (people.length < 2) return null;

  const mark = () =>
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
  const together = () => (guard ? guard(mark) : mark());

  return (
    <Card style={{ gap: spacing.md }}>
      {!doneToday && <Button label="La hicimos en común" variant="secondary" onPress={together} />}
      <Text style={{ fontSize: 13, color: colors.inkMuted }}>
        Para cambiar quién la hace (rotar, siempre una persona o en común), «Editar la tarea».
      </Text>
      {cost.sheet}
    </Card>
  );
}
