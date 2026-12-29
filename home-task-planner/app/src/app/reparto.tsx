import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import {
  useLoadSharesRaw,
  useLocalSetting,
  useMembers,
  usePlanOverrides,
  useTaskViews,
} from '@/db/hooks';
import { clearPlanOverrides, setPlanAssignee, weekPlanData } from '@/db/plan';
import {
  applyRebalance,
  AUTO_REBALANCE_KEY,
  parseAutoLog,
  undoAutoChange,
  weekRebalance,
} from '@/db/rebalance';
import { formatLongDate, formatRelativeDay, type ISODate } from '@/domain/dates';
import {
  isAgreed,
  parseLoadShares,
  roundedPercents,
  shareWeights,
  sharesLabel,
} from '@/domain/loadShares';
import { changeWhy, type RebalanceChange } from '@/domain/rebalance';
import {
  durationLabel,
  imbalanceLabel,
  overrideId,
  planImbalance,
  type PlanItem,
  type PlanSource,
} from '@/domain/weekPlan';
import { useToday } from '@/lib/useToday';
import { syncSoon } from '@/sync/manager';
import { Button, Card, Chip, EmptyState, SectionTitle } from '@/ui/components';
import { MemberBadge } from '@/ui/MemberBadge';
import { ListGroup, ListRow } from '@/ui/ListGroup';
import { RealFrequencyLink } from '@/ui/RealFrequencyCard';
import { colors, radius, spacing } from '@/ui/theme';
import { alertSheet } from '@/ui/confirm';

const SOURCE_LABEL: Partial<Record<PlanSource, string>> = {
  manual: 'a mano',
  fixed: 'fija',
  proposed: 'propuesta',
  open: 'para quien pueda',
  nobody: 'no hay nadie',
};

const itemKey = (i: PlanItem) => overrideId(i.taskId, i.date);

/** Reparto de la semana: quién hará qué hoy y los 6 días siguientes, ajustable a mano. */
export default function Reparto() {
  const today = useToday();
  const people = useMembers();
  // Suscribe la pantalla a los cambios de tareas, registros y reparto a mano.
  const { views } = useTaskViews(today);
  usePlanOverrides();
  // Ajuste automático de hoy (0.84, RA1 y RA7): se guarda en este móvil al sincronizar.
  const autoLog = parseAutoLog(useLocalSetting(AUTO_REBALANCE_KEY));
  const autoToday = autoLog?.day === today ? autoLog.changes : [];
  // Hecho en otro móvil (0.86, RV7): se ven las tareas que cambió, sin «Deshacer».
  const elsewhere =
    autoToday.length === 0
      ? views.filter((v) => v.autoOn === today && v.assignedMemberId && !v.doneTodayId)
      : [];
  const intensityOf = new Map(views.map((v) => [v.id, v.intensity]));
  const [open, setOpen] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const plan = weekPlanData(db, today);
  const memberIds = people.map((p) => p.id);
  const person = new Map(people.map((p) => [p.id, p]));
  const maxMinutes = Math.max(1, ...memberIds.map((id) => plan.minutes.get(id) ?? 0));
  // Cómo repartimos (0.99, QE3): con un porcentaje acordado, lo justo es ese porcentaje.
  const shares = parseLoadShares(useLoadSharesRaw());
  const agreed = isAgreed(memberIds, shares);
  const target = roundedPercents(memberIds, shares);
  const fairness = imbalanceLabel(
    planImbalance(plan.minutes, memberIds, agreed ? shareWeights(memberIds, shares) : null),
  );
  const manualCount = plan.items.filter((i) => i.source === 'manual').length;
  const heavyCount = (id: string) =>
    plan.items.filter((i) => i.memberId === id && intensityOf.get(i.taskId) === 3).length;
  const nameOf = (id: string | null) => (id ? (person.get(id)?.name ?? 'alguien') : 'nadie');
  const undoAuto = (c: RebalanceChange) => {
    if (!undoAutoChange(db, c, new Date())) {
      alertSheet('Ya no se puede deshacer', 'Esa tarea ya ha cambiado de persona o se ha hecho.', [
        { text: 'Vale' },
      ]);
      return;
    }
    syncSoon(300);
  };

  const days = new Map<ISODate, PlanItem[]>();
  for (const item of plan.items) {
    const list = days.get(item.date) ?? [];
    list.push(item);
    days.set(item.date, list);
  }

  const choose = (item: PlanItem, memberId: string | null) => {
    setPlanAssignee(db, item, memberId, today, new Date());
    setOpen(null);
  };

  const resetAll = () =>
    alertSheet(
      'Volver al reparto por carga',
      'Se quitan los cambios a mano de esta semana. Lo que ya toca hoy no cambia.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Quitar cambios',
          style: 'destructive',
          onPress: () => clearPlanOverrides(db, plan.from, plan.to, new Date()),
        },
      ],
    );

  // «Recalcular reparto» (0.39): lo pendiente de la semana, según lo hecho desde el lunes.
  const recalculate = () => {
    const r = weekRebalance(db, today);
    if (r.changes.length === 0) {
      alertSheet(
        'El reparto ya está equilibrado',
        'Con lo hecho desde el lunes, no hace falta cambiar a nadie de tarea.',
        [{ text: 'Vale' }],
      );
      return;
    }
    const name = (id: string | null) => (id ? (person.get(id)?.name ?? 'alguien') : 'nadie');
    const totals = memberIds
      .map(
        (id) =>
          `${name(id)}: ${durationLabel(r.before.get(id) ?? 0)} → ${durationLabel(r.after.get(id) ?? 0)}`,
      )
      .join('\n');
    const shown = r.changes
      .slice(0, 6)
      .map((c) => `«${c.title}»: ${name(c.from)} → ${name(c.to)}${changeWhy(c)}`);
    const more = r.changes.length > 6 ? `\ny ${r.changes.length - 6} más` : '';
    alertSheet(
      'Recalcular reparto',
      `Contando lo hecho desde el lunes, la semana quedaría (hecho + pendiente):\n${totals}\n\nCambian ${r.changes.length === 1 ? '1 tarea' : `${r.changes.length} tareas`}:\n${shown.join('\n')}${more}`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Recalcular',
          onPress: () => {
            const n = applyRebalance(db, r, new Date());
            setNotice(
              `Reparto recalculado: ${n === 1 ? '1 tarea cambia' : `${n} tareas cambian`} de persona.`,
            );
          },
        },
      ],
    );
  };

  if (people.length < 2) {
    return (
      <EmptyState
        title="Reparto entre varias personas"
        body="Cuando haya alguien más en el hogar (Hogar › Invitar a alguien), aquí verás cómo se reparte la semana."
      />
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <RealFrequencyLink version={views} />
      <Card style={{ gap: spacing.sm, backgroundColor: colors.primarySoft }}>
        <Text style={styles.strong}>Se ajusta solo cada día</Text>
        <Text style={styles.help}>
          {elsewhere.length > 0
            ? `Hoy: ${elsewhere.length === 1 ? '1 cambio' : `${elsewhere.length} cambios`} (desde otro móvil).`
            : autoToday.length === 0
              ? 'Hoy no ha hecho falta cambiar nada.'
              : `Hoy: ${autoToday.length === 1 ? '1 cambio' : `${autoToday.length} cambios`}.`}{' '}
          Lo de hoy, lo elegido a mano y lo pedido no se mueven.
        </Text>
        {elsewhere.map((v) => (
          <Text key={v.id} style={styles.help}>
            «{v.title}» → {nameOf(v.assignedMemberId)}
          </Text>
        ))}
        {autoToday.map((c) => (
          <View key={c.taskId} style={styles.autoRow}>
            <Text style={[styles.help, { flex: 1 }]}>
              «{c.title}»: {nameOf(c.from)} → {nameOf(c.to)}
              {changeWhy(c)}
            </Text>
            {c.from && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Deshacer: «${c.title}» vuelve a ${nameOf(c.from)}`}
                onPress={() => undoAuto(c)}
                hitSlop={8}
              >
                <Text style={styles.autoUndo}>Deshacer</Text>
              </Pressable>
            )}
          </View>
        ))}
      </Card>
      <Card style={{ gap: spacing.md }}>
        <Text style={styles.help}>
          Hoy y los 6 días siguientes, suponiendo que cada tarea se hace el día que toca. Lo nuevo
          se reparte a quien menos carga lleve; toca una tarea para elegir tú quién la hace.
        </Text>
        {memberIds.map((id) => {
          const p = person.get(id)!;
          const minutes = plan.minutes.get(id) ?? 0;
          return (
            <View key={id} style={styles.personRow}>
              <MemberBadge who={{ name: p.name, color: p.color }} size={28} />
              <View style={{ flex: 1, gap: 4 }}>
                <View style={styles.personHead}>
                  <Text style={styles.strong}>{p.name}</Text>
                  <Text style={styles.help}>
                    {durationLabel(minutes)}
                    {agreed ? ` · objetivo ${target.get(id)} %` : ''}
                    {heavyCount(id) > 0
                      ? ` · ${heavyCount(id)} ${heavyCount(id) === 1 ? 'intensa' : 'intensas'}`
                      : ''}
                  </Text>
                </View>
                <View style={styles.track}>
                  <View
                    style={[
                      styles.fill,
                      { width: `${(minutes / maxMinutes) * 100}%`, backgroundColor: p.color },
                    ]}
                  />
                </View>
              </View>
            </View>
          );
        })}
        {fairness && <Text style={styles.strong}>{fairness}</Text>}
        {plan.unassigned > 0 && (
          <Text style={styles.help}>
            Sin nadie aún: {durationLabel(plan.unassigned)} (pendientes del hogar o días sin nadie
            en casa).
          </Text>
        )}
        <ListGroup>
          <ListRow
            label="Cómo repartimos"
            value={sharesLabel(memberIds, shares)}
            onPress={() => router.push('/como-repartimos')}
          />
        </ListGroup>
        <Button label="Recalcular reparto" onPress={recalculate} />
        <Text style={styles.help}>
          Vuelve a repartir lo pendiente de la semana contando lo que cada uno ya ha hecho desde el
          lunes. No toca las fijas, las conjuntas, lo elegido a mano ni lo pedido.
        </Text>
        {notice && <Text style={styles.strong}>{notice}</Text>}
        {manualCount > 0 && (
          <Button
            label={`Quitar cambios a mano (${manualCount})`}
            variant="secondary"
            onPress={resetAll}
          />
        )}
      </Card>

      {[...days].map(([day, items]) => (
        <View key={day} style={{ gap: spacing.sm }}>
          <SectionTitle>
            {day === today
              ? 'Hoy'
              : formatRelativeDay(day, today) === 'mañana'
                ? 'Mañana'
                : formatLongDate(day)}
          </SectionTitle>
          <Card style={{ gap: spacing.sm }}>
            {items.map((item) => {
              const view = plan.views.get(item.taskId);
              const who = item.memberId ? person.get(item.memberId) : undefined;
              const key = itemKey(item);
              const expanded = open === key;
              const tag = SOURCE_LABEL[item.source];
              return (
                <View key={key} style={{ gap: spacing.sm }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: !item.editable, expanded }}
                    accessibilityLabel={`${view?.title ?? 'Tarea'}: ${
                      item.source === 'joint' ? 'en común' : who ? who.name : (tag ?? 'sin nadie')
                    }${item.editable ? '. Toca para cambiar quién la hace' : ''}`}
                    disabled={!item.editable}
                    onPress={() => setOpen(expanded ? null : key)}
                    style={styles.row}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.title}>{view?.title ?? 'Tarea'}</Text>
                      <Text style={styles.help}>
                        {view?.roomName} · {durationLabel(item.estMinutes)}
                        {item.overdue ? ' · vencida' : ''}
                        {tag ? ` · ${tag}` : ''}
                      </Text>
                    </View>
                    <MemberBadge
                      who={
                        item.source === 'joint'
                          ? 'joint'
                          : who
                            ? { name: who.name, color: who.color }
                            : 'household'
                      }
                    />
                  </Pressable>
                  {expanded && (
                    <View style={styles.chips}>
                      {people.map((p) => (
                        <Chip
                          key={p.id}
                          label={p.name}
                          selected={item.memberId === p.id}
                          onPress={() => choose(item, p.id)}
                        />
                      ))}
                      <Chip
                        label="Por carga"
                        selected={item.source === 'proposed' || item.source === 'current'}
                        onPress={() => choose(item, null)}
                      />
                    </View>
                  )}
                </View>
              );
            })}
          </Card>
        </View>
      ))}
      {plan.items.length === 0 && (
        <EmptyState title="Nada previsto" body="No hay tareas en los próximos 7 días." />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  autoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  autoUndo: { fontSize: 14, fontWeight: '700', color: colors.primaryDark },
  content: { padding: spacing.lg, paddingBottom: 60, gap: spacing.md },
  help: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  strong: { fontWeight: '700', color: colors.ink },
  title: { fontSize: 15, fontWeight: '600', color: colors.ink },
  personRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  personHead: { flexDirection: 'row', justifyContent: 'space-between' },
  track: {
    height: 8,
    borderRadius: radius.sm,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  fill: { height: 8, borderRadius: radius.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
