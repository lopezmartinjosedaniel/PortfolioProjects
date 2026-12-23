import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { db } from '@/db/client';
import { useHousehold, useLocalSetting, useMascotOn, useMembers, useTaskViews } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import { houseProgress, type RoomView } from '@/db/views';
import { formatRelativeDay } from '@/domain/dates';
import { useToday } from '@/lib/useToday';
import { Button } from '@/ui/components';
import { Mascot } from '@/ui/Mascot';
import { ProgressRing } from '@/ui/ProgressRing';
import { rowBadge } from '@/ui/MemberBadge';
import { ROOMS_VIEW_KEY, RoomTaskList } from '@/ui/RoomTaskList';
import { useTourAnchor } from '@/ui/tourTargets';
import { colors, fonts, radius, spacing } from '@/ui/theme';

const pct = (v: number) => `${Math.round(v * 100)}%`;
const tone = (v: number) =>
  v < 0.5 ? colors.urgencyHigh : v < 0.7 ? colors.urgencyMid : colors.urgencyLow;
const toneText = (v: number) =>
  v < 0.5 ? colors.danger : v < 0.7 ? colors.warningText : colors.primaryDark;

function pendingLabel(r: RoomView) {
  if (r.taskCount === 0) return 'Sin tareas';
  if (r.due === 0) return 'Nada para hoy';
  const done = `${r.doneToday} de ${r.due} hechas`;
  if (r.overdue > 0) return `${done} · ${r.overdue === 1 ? '1 vencida' : `${r.overdue} vencidas`}`;
  if (r.pending > 0) return `${done} · ${r.pending === 1 ? 'queda 1' : `quedan ${r.pending}`}`;
  return `${done} · al día`;
}

export default function HabitacionesScreen() {
  const roomAnchor = useTourAnchor('habitaciones.room');
  const today = useToday();
  const { household } = useHousehold();
  const { roomViews, views } = useTaskViews(today);
  const people = useMembers();
  const asList = useLocalSetting(ROOMS_VIEW_KEY) === 'list';
  // Progreso de hoy (0.39.1): sobre lo vencido y lo de hoy, como «N de M hechas» en Hoy.
  const house = houseProgress(roomViews);
  const houseDue = roomViews.reduce((s, r) => s + r.due, 0);
  const houseDone = roomViews.reduce((s, r) => s + r.doneToday, 0);
  const mascot = useMascotOn();
  const housePending = roomViews.reduce((s, r) => s + r.pending, 0);
  // «Lo urgente» de toda la casa (0.57): empieza por la habitación que más lo necesita.
  const neediest = [...roomViews]
    .filter((r) => r.pending > 0)
    .sort((a, b) => b.overdue - a.overdue || a.progress - b.progress)[0];
  const worst = [...roomViews]
    .filter((r) => r.pending > 0 && r.progress < 0.5)
    .sort((a, b) => b.overdue - a.overdue || a.progress - b.progress)
    .slice(0, 2)
    .map((r) => r.name);
  // Selección de varias habitaciones para añadirles la misma tarea.
  const [selected, setSelected] = useState<string[] | null>(null);
  const selecting = selected !== null;
  const toggle = (id: string) =>
    setSelected((cur) =>
      cur === null ? [id] : cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id],
    );
  const addTask = () => {
    if (!selected?.length) return;
    router.push({ pathname: '/tarea/nueva', params: { rooms: selected.join(',') } });
    setSelected(null);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.subtitle}>{household?.name}</Text>
            <Text accessibilityRole="header" style={styles.title}>
              Habitaciones
            </Text>
          </View>
          {!selecting && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Buscar tareas"
              onPress={() => router.push('/buscar')}
              hitSlop={8}
              style={styles.search}
            >
              <Ionicons name="search" size={25} color={colors.ink} />
            </Pressable>
          )}
          {roomViews.length > 1 && !asList && (
            <Pressable
              accessibilityRole="button"
              accessibilityHint="Para añadir la misma tarea a varias habitaciones"
              onPress={() => setSelected(selecting ? null : [])}
              hitSlop={8}
              style={styles.selectBtn}
            >
              <Text style={styles.selectLabel}>{selecting ? 'Cancelar' : 'Seleccionar'}</Text>
            </Pressable>
          )}
        </View>
        {selecting && (
          <Text style={styles.summaryHint}>
            Toca las habitaciones a las que quieras añadir una tarea (por ejemplo «Barrer» en varias
            a la vez).{' '}
            <Text
              style={styles.link}
              onPress={() =>
                setSelected(selected.length === roomViews.length ? [] : roomViews.map((r) => r.id))
              }
            >
              {selected.length === roomViews.length ? 'Ninguna' : 'Todas'}
            </Text>
          </Text>
        )}

        <View style={styles.summary}>
          {mascot && (
            <View style={styles.summaryMascot}>
              <Mascot size={40} expression={worst.length > 0 ? 'worried' : 'happy'} />
            </View>
          )}
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.summaryTitle}>Toda la casa · {pct(house)}</Text>
            <Text style={styles.summaryText}>
              {houseDue === 0
                ? 'Hoy no hay nada vencido ni para hoy.'
                : `Hoy: ${houseDone} de ${houseDue} hechas${housePending > 0 ? ` · quedan ${housePending}` : ''}.`}{' '}
              {worst.length > 0
                ? `${worst.join(' y ')} necesitan atención.`
                : houseDue > houseDone
                  ? 'Vais bien.'
                  : ''}
            </Text>
          </View>
          {neediest && !selecting && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Hacer lo urgente, empezando por ${neediest.name}`}
              onPress={() =>
                router.push({ pathname: '/habitacion/urgente', params: { id: neediest.id } })
              }
              style={({ pressed }) => [styles.summaryBtn, pressed && { opacity: 0.8 }]}
            >
              <Text style={styles.summaryBtnText}>Lo urgente</Text>
            </Pressable>
          )}
        </View>

        {!selecting && roomViews.length > 0 && (
          <View style={styles.viewSwitch}>
            <Text style={styles.viewLabel}>Ver todas las tareas en lista</Text>
            <Switch
              accessibilityLabel="Ver las habitaciones como lista de tareas"
              value={asList}
              onValueChange={(on) => setLocal(db, ROOMS_VIEW_KEY, on ? 'list' : null)}
              trackColor={{ true: colors.primary, false: colors.border }}
              thumbColor={colors.surface}
            />
          </View>
        )}

        {asList && !selecting ? (
          <RoomTaskList
            rooms={roomViews}
            tasks={views}
            today={today}
            assigneeOf={(t) => rowBadge(t, people)}
            onOpen={(id) => router.push({ pathname: '/tarea/[id]', params: { id } })}
            onEdit={(id) => router.push({ pathname: '/tarea/editar', params: { id } })}
            onAdd={(roomId) => router.push({ pathname: '/tarea/nueva', params: { roomId } })}
            onUrgent={(id) => router.push({ pathname: '/habitacion/urgente', params: { id } })}
            firstRef={roomAnchor}
          />
        ) : (
          <View style={styles.grid}>
            {roomViews.map((r, i) => {
              const isSelected = selected?.includes(r.id) ?? false;
              return (
                <Pressable
                  key={r.id}
                  ref={i === 0 ? roomAnchor : undefined}
                  accessibilityRole={selecting ? 'checkbox' : 'button'}
                  accessibilityState={selecting ? { checked: isSelected } : undefined}
                  accessibilityLabel={`${r.name}, ${pct(r.progress)}, ${pendingLabel(r)}`}
                  accessibilityHint={selecting ? undefined : 'Mantén pulsado para elegir varias'}
                  onPress={() =>
                    selecting
                      ? toggle(r.id)
                      : router.push({ pathname: '/habitacion/[id]', params: { id: r.id } })
                  }
                  onLongPress={() => toggle(r.id)}
                  style={({ pressed }) => [
                    styles.card,
                    isSelected && styles.cardSelected,
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <View style={styles.cardHead}>
                    <ProgressRing value={r.progress} color={tone(r.progress)} />
                    {selecting && (
                      <Ionicons
                        name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                        size={22}
                        color={isSelected ? colors.primary : colors.textSecondary}
                      />
                    )}
                  </View>
                  <Text style={styles.cardName} numberOfLines={1}>
                    {r.name}
                  </Text>
                  <Text style={[styles.cardMeta, r.overdue > 0 && { color: toneText(r.progress) }]}>
                    {pendingLabel(r)}
                  </Text>
                  {!selecting && r.pending > 0 && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Hacer lo urgente en ${r.name}`}
                      hitSlop={6}
                      onPress={() =>
                        router.push({ pathname: '/habitacion/urgente', params: { id: r.id } })
                      }
                      style={({ pressed }) => [styles.urgent, pressed && { opacity: 0.7 }]}
                    >
                      <Ionicons name="play" size={12} color={colors.primaryDark} />
                      <Text style={styles.urgentText}>Hacer lo urgente</Text>
                    </Pressable>
                  )}
                  {r.next && (
                    <Text style={styles.cardNext} numberOfLines={2}>
                      Próxima: {r.next.title} (
                      {formatRelativeDay(r.next.due < today ? today : r.next.due, today)})
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        )}

        {!selecting && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/habitacion/nueva')}
            style={({ pressed }) => [styles.add, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.addLabel}>+ Añadir habitación</Text>
          </Pressable>
        )}
      </ScrollView>
      {selecting && (
        <View style={styles.bar}>
          <Button
            label={
              selected.length === 0
                ? 'Elige habitaciones'
                : selected.length === 1
                  ? 'Añadir tarea a 1 habitación'
                  : `Añadir tarea a ${selected.length} habitaciones`
            }
            disabled={selected.length === 0}
            onPress={addTask}
          />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, paddingBottom: spacing.xxl * 2, gap: spacing.lg },
  subtitle: { fontSize: 13, color: colors.textSecondary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  search: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  selectBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm },
  selectLabel: { fontSize: 15, fontWeight: '600', color: colors.primary },
  summaryHint: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  link: { color: colors.primary, fontWeight: '700' },
  cardSelected: { borderWidth: 2, borderColor: colors.primary },
  title: { fontSize: 30, fontFamily: fonts.display, color: colors.ink, marginTop: 2 },
  summary: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  summaryMascot: { width: 40, height: 40 },
  summaryTitle: { fontSize: 17, fontFamily: fonts.heading, color: colors.ink },
  summaryText: { fontSize: 13, lineHeight: 18, color: colors.textSecondary },
  summaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    minHeight: 40,
    justifyContent: 'center',
  },
  summaryBtnText: { fontSize: 13, fontWeight: '700', color: colors.onAccent },
  viewSwitch: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48 },
  viewLabel: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  // Encima de la barra de pestañas, que ya deja sitio a la de Android.
  bar: {
    padding: spacing.md,
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  card: {
    borderWidth: 2,
    borderColor: 'transparent',
    width: '47.8%',
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: 14,
    gap: spacing.sm,
  },
  cardHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  cardName: { fontSize: 16, fontFamily: fonts.heading, color: colors.ink },
  cardMeta: { fontSize: 12, color: colors.textSecondary },
  urgent: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.primarySoft,
  },
  urgentText: { fontSize: 12, fontWeight: '600', color: colors.primaryDark },
  cardNext: { fontSize: 12, color: colors.ink },
  add: {
    minHeight: 52,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addLabel: { fontSize: 15, fontWeight: '600', color: colors.ink },
});
