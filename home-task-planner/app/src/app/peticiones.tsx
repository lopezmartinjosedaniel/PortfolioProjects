import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useMascotOn, useMembers, useTaskViews } from '@/db/hooks';
import { acceptRequest, cancelRequest, claimTask, declineRequest } from '@/db/requests';
import type { TaskView } from '@/db/views';
import { formatRelativeDay } from '@/domain/dates';
import { markInboxSeen, useInbox } from '@/lib/useInbox';
import { useNow } from '@/lib/useNow';
import { useToday } from '@/lib/useToday';
import { syncSoon } from '@/sync/manager';
import { Button, Card, EmptyState, SectionTitle } from '@/ui/components';
import { MemberBadge } from '@/ui/MemberBadge';
import { colors, spacing } from '@/ui/theme';

const STATUS_TEXT = {
  accepted: 'ha aceptado',
  declined: 'no puede hacer',
  expired: 'no respondió a tiempo:',
} as const;

function hoursLeft(expiresAt: string, now: number): string {
  const h = Math.max(0, Math.round((new Date(expiresAt).getTime() - now) / 3600_000));
  return h <= 1 ? 'caduca en menos de una hora' : `caduca en ${h} h`;
}

/** Peticiones y avisos (espec. HU6.5): responder, cancelar, novedades y pendientes del hogar. */
export default function Peticiones() {
  const mascot = useMascotOn();
  const today = useToday();
  const { views } = useTaskViews(today);
  const people = useMembers();
  const inbox = useInbox();
  const meId = inbox.meId;
  const byId = new Map(views.map((v) => [v.id, v]));
  const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? 'Alguien';
  const personOf = (id: string) => people.find((p) => p.id === id);
  const householdPending = views.filter((v) => v.openToAll && !v.doneTodayId);
  const now = useNow(60_000);

  // Al salir de la pantalla, lo que se ha visto deja de contar en el indicador.
  useFocusEffect(useCallback(() => () => markInboxSeen(), []));

  const act = (fn: () => void) => {
    fn();
    syncSoon(300);
  };
  const taskLine = (t: TaskView | undefined) =>
    t ? `${t.roomName} · ~${t.estMinutes} min · toca ${formatRelativeDay(t.due, today)}` : '';

  const nothing =
    inbox.incoming.length +
      inbox.outgoing.length +
      inbox.updates.length +
      householdPending.length ===
    0;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {nothing && (
        <EmptyState
          mascot={mascot ? 'happy' : null}
          title="Nada pendiente"
          body="Aquí verás lo que te pidan, lo que pidas y las tareas que se quedan para quien pueda. Para pedir una tarea tuya, ábrela y toca «Pedir a otra persona»."
        />
      )}

      {inbox.incoming.length > 0 && (
        <>
          <SectionTitle color={colors.primaryDark}>Te piden · {inbox.incoming.length}</SectionTitle>
          {inbox.incoming.map((r) => {
            const t = byId.get(r.taskId);
            const from = personOf(r.fromMemberId);
            return (
              <Card key={r.id} style={styles.card}>
                <View style={styles.row}>
                  {from && <MemberBadge who={{ name: from.name, color: from.color }} size={32} />}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.strong}>
                      {nameOf(r.fromMemberId)} te pide «{t?.title ?? 'una tarea'}»
                    </Text>
                    <Text style={styles.help}>{taskLine(t)}</Text>
                    <Text style={styles.help}>{hoursLeft(r.expiresAt, now)}</Text>
                  </View>
                </View>
                <View style={styles.row}>
                  <Button
                    label="Aceptar"
                    style={{ flex: 1 }}
                    onPress={() => act(() => acceptRequest(db, r.id, new Date()))}
                  />
                  <Button
                    label="No puedo"
                    variant="secondary"
                    style={{ flex: 1 }}
                    onPress={() => act(() => declineRequest(db, r.id, new Date()))}
                  />
                </View>
                <Text style={styles.help}>
                  Si no puedes, o no respondes en 24 h, queda pendiente del hogar para quien pueda.
                </Text>
              </Card>
            );
          })}
        </>
      )}

      {householdPending.length > 0 && (
        <>
          <SectionTitle>Pendientes del hogar · {householdPending.length}</SectionTitle>
          <Card style={{ gap: spacing.md }}>
            {householdPending.map((t) => (
              <View key={t.id} style={styles.row}>
                <MemberBadge who="household" />
                <Pressable
                  accessibilityRole="button"
                  style={{ flex: 1 }}
                  onPress={() => router.push({ pathname: '/tarea/[id]', params: { id: t.id } })}
                >
                  <Text style={styles.strong}>{t.title}</Text>
                  <Text style={styles.help}>{taskLine(t)}</Text>
                </Pressable>
                {meId && (
                  <Button
                    label="Me la quedo"
                    variant="secondary"
                    onPress={() => act(() => claimTask(db, t.id, meId, new Date()))}
                  />
                )}
              </View>
            ))}
            <Text style={styles.help}>
              Nadie la tiene asignada: la ve todo el mundo y la hace quien pueda.
            </Text>
          </Card>
        </>
      )}

      {inbox.outgoing.length > 0 && (
        <>
          <SectionTitle>Has pedido · {inbox.outgoing.length}</SectionTitle>
          <Card style={{ gap: spacing.md }}>
            {inbox.outgoing.map((r) => {
              const t = byId.get(r.taskId);
              return (
                <View key={r.id} style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.strong}>{t?.title ?? 'Tarea'}</Text>
                    <Text style={styles.help}>
                      Esperando a {nameOf(r.toMemberId)} · {hoursLeft(r.expiresAt, now)}. Mientras,
                      sigue siendo tuya.
                    </Text>
                  </View>
                  <Button
                    label="Retirar"
                    variant="secondary"
                    onPress={() => act(() => cancelRequest(db, r.id, new Date()))}
                  />
                </View>
              );
            })}
          </Card>
        </>
      )}

      {inbox.updates.length > 0 && (
        <>
          <SectionTitle>Novedades</SectionTitle>
          <Card style={{ gap: spacing.md }}>
            {inbox.updates.map((r) => {
              const t = byId.get(r.taskId);
              const status = r.status as keyof typeof STATUS_TEXT;
              return (
                <View key={r.id} style={styles.row}>
                  <View
                    style={[
                      styles.dot,
                      { backgroundColor: status === 'accepted' ? colors.primary : colors.vacation },
                    ]}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.body}>
                      {nameOf(r.toMemberId)} {STATUS_TEXT[status]} «{t?.title ?? 'la tarea'}»
                    </Text>
                    <Text style={styles.help}>
                      {status === 'accepted' ? 'Ahora es suya.' : 'Ha quedado pendiente del hogar.'}{' '}
                      {r.respondedAt
                        ? new Date(r.respondedAt).toLocaleString('es-ES', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })
                        : ''}
                    </Text>
                  </View>
                </View>
              );
            })}
          </Card>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 60 },
  card: { gap: spacing.md, borderLeftWidth: 5, borderLeftColor: colors.primary },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  strong: { fontSize: 15, fontWeight: '700', color: colors.ink },
  body: { fontSize: 14, color: colors.ink },
  help: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
