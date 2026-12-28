import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { db } from '@/db/client';
import { myCapState } from '@/db/dayCapData';
import { useAbsences, useLocalSetting, useMe, useMembers, useTaskViews } from '@/db/hooks';
import { postponeTask } from '@/db/repo';
import { formatRelativeDay } from '@/domain/dates';
import { useBusyDays } from '@/calendar/busyDays';
import { awayMinutesOn } from '@/domain/absences';
import { capForDay, DAY_CAP_KEY, parseDayCap, planOverflow } from '@/domain/dayCap';
import { useToday } from '@/lib/useToday';
import { Button, EmptyState } from '@/ui/components';
import { ListGroup, ListRow } from '@/ui/ListGroup';
import { colors, spacing } from '@/ui/theme';

/**
 * «Pasar lo que sobra» (0.94, QC2): propone mover a días con menos carga lo que menos urge
 * de hoy, hasta quedar en el tope. No se mueve nada hasta confirmar.
 */
export default function Aligerar() {
  const today = useToday();
  const { views } = useTaskViews(today);
  const me = useMe();
  const people = useMembers();
  const absences = useAbsences();
  const fullCap = parseDayCap(useLocalSetting(DAY_CAP_KEY));
  // Con una ausencia de unas horas hoy (0.96), el tope baja.
  const cap =
    fullCap !== null && me ? capForDay(fullCap, awayMinutesOn(absences, me.id, today)) : fullCap;
  const state = useMemo(
    () =>
      myCapState(
        views,
        people.length > 1 ? (me?.id ?? null) : null,
        today,
        absences,
        people.map((p) => p.id),
      ),
    [views, me?.id, people, today, absences],
  );
  const busy = useBusyDays(today);
  const moves = cap
    ? planOverflow(state.mine, cap, state.load, today, (d) => busy.full.has(d))
    : [];
  const left = state.minutes - moves.reduce((s, m) => s + m.minutes, 0);

  if (!cap || moves.length === 0) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <EmptyState
          title={cap ? 'No hay nada que mover' : 'Sin tope diario'}
          body={
            cap
              ? 'Lo de hoy cabe en tu tope, o lo que sobra no se puede mover sin que se te venza (lo vencido, lo diario y lo fijado para hoy se quedan).'
              : 'Pon tu tope en Ajustes › Mi día › Tope diario.'
          }
        />
        <Button label="Volver" variant="secondary" onPress={() => router.back()} />
      </ScrollView>
    );
  }

  const confirm = () => {
    const now = new Date();
    for (const m of moves) postponeTask(db, m.id, m.to, now);
    router.back();
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.help}>
        Hoy te tocan ~{state.minutes} min y tu tope es de {cap}. Se mueven las que menos urgen a los
        días en que llevas menos; nada se queda vencido por esto.
      </Text>
      <ListGroup title="Se mueven">
        {moves.map((m) => (
          <ListRow
            key={m.id}
            label={m.title}
            value={`${formatRelativeDay(m.to, today)} · ${m.minutes} min`}
            onPress={() => router.push({ pathname: '/tarea/[id]', params: { id: m.id } })}
          />
        ))}
      </ListGroup>
      <Text style={styles.help}>
        {left > cap
          ? `Te quedan ~${left} min hoy: lo demás está vencido, es diario o está fijado para hoy.`
          : `Te quedan ~${left} min hoy.`}
      </Text>
      <Button
        label={moves.length === 1 ? 'Mover 1 tarea' : `Mover ${moves.length} tareas`}
        onPress={confirm}
      />
      <Button label="Cancelar" variant="secondary" onPress={() => router.back()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  help: { fontSize: 14, lineHeight: 20, color: colors.textSecondary },
});
