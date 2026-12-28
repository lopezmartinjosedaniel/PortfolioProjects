import { Text, View } from 'react-native';

import { db } from '@/db/client';
import { useMembers, useRequests } from '@/db/hooks';
import {
  acceptRequest,
  cancelRequest,
  claimTask,
  createRequest,
  declineRequest,
  giveBackTask,
  requestTarget,
  takeTask,
} from '@/db/requests';
import { activeTaken } from '@/domain/inbox';
import type { ISODate } from '@/domain/dates';
import { REQUEST_TTL_HOURS } from '@/domain/requests';
import { syncSoon } from '@/sync/manager';

import { Button, Card, FieldLabel } from './components';
import { colors, spacing } from './theme';
import { alertSheet } from './confirm';

type Props = {
  task: { id: string; title: string; mode: string; assignedMemberId: string | null };
  openToAll: boolean;
  doneToday: boolean;
  /** Última vez que se hizo, para saber si un «La hago yo» sigue vigente. */
  lastDone?: string | null;
  meId: string;
  today: ISODate;
};

const help = { fontSize: 13, lineHeight: 19, color: colors.textSecondary } as const;
const body = { fontSize: 14, color: colors.ink } as const;

/** Pedir la tarea a otra persona, o responder si te la piden (espec. HU6.5). */
export function RequestCard({ task, openToAll, doneToday, lastDone, meId, today }: Props) {
  const people = useMembers();
  const requests = useRequests();
  const open = requests.find((r) => r.taskId === task.id && r.status === 'open');
  const taken = activeTaken(requests, {
    id: task.id,
    assignedMemberId: task.assignedMemberId,
    doneTodayId: doneToday ? 'hecha' : null,
    lastDone: lastDone ?? null,
  });
  if (people.length < 2 || task.mode === 'joint' || doneToday) return null;

  const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? 'alguien';
  const run = (fn: () => void) => {
    try {
      fn();
      syncSoon(300);
    } catch (e) {
      alertSheet('No se ha podido', e instanceof Error ? e.message : String(e));
    }
  };

  if (open && open.toMemberId === meId) {
    return (
      <Card style={{ gap: spacing.sm, borderLeftWidth: 5, borderLeftColor: colors.primary }}>
        <FieldLabel>Te la piden</FieldLabel>
        <Text style={body}>{nameOf(open.fromMemberId)} te pide que hagas esta tarea.</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button
            label="Aceptar"
            style={{ flex: 1 }}
            onPress={() => run(() => acceptRequest(db, open.id, new Date()))}
          />
          <Button
            label="No puedo"
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => run(() => declineRequest(db, open.id, new Date()))}
          />
        </View>
        <Text style={help}>Si no puedes, queda pendiente del hogar para quien pueda.</Text>
      </Card>
    );
  }

  if (open && open.fromMemberId === meId) {
    return (
      <Card style={{ gap: spacing.sm }}>
        <FieldLabel>Pedida</FieldLabel>
        <Text style={body}>
          Se la has pedido a {nameOf(open.toMemberId)}. Hasta que acepte, sigue siendo tuya.
        </Text>
        <Button
          label="Retirar la petición"
          variant="secondary"
          onPress={() => run(() => cancelRequest(db, open.id, new Date()))}
        />
      </Card>
    );
  }

  if (openToAll) {
    return (
      <Card style={{ gap: spacing.sm }}>
        <FieldLabel>Pendiente del hogar</FieldLabel>
        <Text style={help}>Nadie la tiene asignada: la hace quien pueda.</Text>
        <Button
          label="La hago yo"
          onPress={() => run(() => claimTask(db, task.id, meId, new Date()))}
        />
      </Card>
    );
  }

  // «La hago yo» (0.83, lienzo de UX 21): la cogí de otra persona; se puede devolver (LH5).
  if (taken && taken.toMemberId === meId) {
    const from = nameOf(taken.fromMemberId);
    return (
      <Card style={{ gap: spacing.sm }}>
        <FieldLabel>La haces tú</FieldLabel>
        <Text style={body}>La haces por {from}, solo esta vez. Le hemos avisado.</Text>
        <Button
          label={`Devolver a ${from}`}
          variant="secondary"
          onPress={() => run(() => void giveBackTask(db, taken.id, new Date()))}
        />
      </Card>
    );
  }

  // Tarea de otra persona: cogerla voluntariamente (LH1), sin pedir permiso (LH3).
  if (task.assignedMemberId && task.assignedMemberId !== meId && !open) {
    const owner = nameOf(task.assignedMemberId);
    return (
      <Card style={{ gap: spacing.sm }}>
        <FieldLabel>Es de {owner}</FieldLabel>
        <Text style={help}>
          Puedes hacerla tú esta vez. {owner} recibirá un aviso y la siguiente vuelve a repartirse
          como siempre.
        </Text>
        <Button
          label="La hago yo"
          variant="secondary"
          onPress={() => run(() => void takeTask(db, task.id, meId, new Date()))}
        />
      </Card>
    );
  }

  if (task.assignedMemberId !== meId || open) return null;
  const target = requestTarget(db, meId, today);
  if (!target) return null;
  const ask = () =>
    alertSheet(
      `¿Pedir a ${nameOf(target)}?`,
      `${nameOf(target)} tendrá que aceptarla. Si no puede o no responde en ${REQUEST_TTL_HOURS} h, quedará pendiente del hogar.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Pedir',
          onPress: () =>
            run(() =>
              createRequest(db, { taskId: task.id, fromMemberId: meId, today, now: new Date() }),
            ),
        },
      ],
    );
  return (
    <Card style={{ gap: spacing.sm }}>
      <FieldLabel>¿No puedes hacerla?</FieldLabel>
      <Text style={help}>
        {people.length > 2
          ? `Se la pedirás a quien menos carga tiene ahora: ${nameOf(target)}.`
          : `Se la pedirás a ${nameOf(target)}.`}
      </Text>
      <Button label={`Pedir a ${nameOf(target)}`} variant="secondary" onPress={ask} />
    </Card>
  );
}
