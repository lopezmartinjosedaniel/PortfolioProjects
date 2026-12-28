import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { tabUsesTwoPanes, useLayoutClass } from '@/ui/layout';
import { CasaPane, type CasaSelection } from '@/ui/PaneDetail';
import { TwoPane } from '@/ui/TwoPane';
import { BulkBar } from '@/ui/BulkBar';

import { db } from '@/db/client';
import { useHousehold, useLocalSetting, useMascotOn, useMembers, useTaskViews } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import { houseProgress } from '@/db/views';
import { houseLine, roomLine, type RoomTone } from '@/domain/roomLine';
import { neediestRoom } from '@/domain/urgentRun';
import { useToday } from '@/lib/useToday';
import { usePullRefresh } from '@/ui/PullRefresh';
import { Button } from '@/ui/components';
import { alertSheet } from '@/ui/confirm';
import { Mascot } from '@/ui/Mascot';
import { ProgressRing } from '@/ui/ProgressRing';
import { rowBadge } from '@/ui/MemberBadge';
import { ROOMS_VIEW_KEY, RoomTaskList } from '@/ui/RoomTaskList';
import { Segmented } from '@/ui/Segmented';
import { useTourAnchor } from '@/ui/tourTargets';
import { Enter, useScreenStart } from '@/ui/Enter';
import { colors, fonts, radius, spacing, heading, fitLines } from '@/ui/theme';

const pct = (v: number) => `${Math.round(v * 100)}%`;
const tone = (v: number) =>
  v < 0.5 ? colors.urgencyHigh : v < 0.7 ? colors.urgencyMid : colors.urgencyLow;
const LINE_COLOR: Record<RoomTone, string> = {
  overdue: colors.dangerText,
  pending: colors.warningText,
  calm: colors.textSecondary,
};

export default function HabitacionesScreen() {
  const enterSince = useScreenStart();
  const pull = usePullRefresh();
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
  // «Lo urgente» de toda la casa (0.57): empieza por la habitación que más lo necesita.
  const neediest = neediestRoom(roomViews);
  const worst = [...roomViews]
    .filter((r) => r.pending > 0 && r.progress < 0.5)
    .sort((a, b) => b.overdue - a.overdue || a.progress - b.progress)
    .slice(0, 2)
    .map((r) => r.name);
  // Pantallas anchas (0.91, PA1): la habitación o la tarea se abren a la derecha.
  const panes = tabUsesTwoPanes(useLayoutClass(), 'habitaciones');
  const [pane, setPane] = useState<CasaSelection>({ room: null, task: null });
  // Varias tareas a la vez (0.92, QB3), en la vista en lista.
  const [picked, setPicked] = useState<string[] | null>(null);
  const pick = (id: string) =>
    setPicked((cur) =>
      cur === null ? [id] : cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id],
    );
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

  // Menú ⋯ (0.96, HG4 A): lo que actúa sobre las tareas y los gastos, antes en Hogar.
  const openMore = () =>
    alertSheet('Casa', undefined, [
      { text: 'Mantenimiento', onPress: () => router.push('/mantenimiento') },
      { text: 'Limpieza a fondo', onPress: () => router.push('/a-fondo') },
      { text: 'Gastos del hogar', onPress: () => router.push('/gastos') },
      { text: 'Importar tareas', onPress: () => router.push('/importar') },
      { text: 'Bajar el ritmo', onPress: () => router.push('/ritmo') },
      { text: 'Eliminadas hace poco', onPress: () => router.push('/eliminadas') },
      { text: 'Cancelar', style: 'cancel' },
    ]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <TwoPane enabled={panes} detail={<CasaPane sel={pane} onChange={setPane} />}>
        <ScrollView contentContainerStyle={styles.content} refreshControl={pull.refreshControl}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.subtitle}>{household?.name}</Text>
              <Text
                accessibilityRole="header"
                style={styles.title}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                Habitaciones
              </Text>
            </View>
            {!selecting && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Más: mantenimiento, limpieza a fondo, gastos, importar, bajar el ritmo y eliminadas"
                onPress={openMore}
                hitSlop={8}
                style={styles.search}
              >
                <Ionicons name="ellipsis-horizontal" size={23} color={colors.ink} />
              </Pressable>
            )}
            {!selecting && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Visitas en casa: preparar la casa para una fecha"
                onPress={() => router.push('/visitas')}
                hitSlop={8}
                style={styles.search}
              >
                <Ionicons name="sparkles-outline" size={23} color={colors.ink} />
              </Pressable>
            )}
            {!selecting && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Buscar tareas"
                onPress={() => router.push('/buscar')}
                hitSlop={8}
                style={styles.search}
              >
                <Ionicons name="search" size={23} color={colors.ink} />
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
              Toca las habitaciones a las que quieras añadir una tarea (por ejemplo «Barrer» en
              varias a la vez).{' '}
              <Text
                accessibilityRole="button"
                style={styles.link}
                onPress={() =>
                  setSelected(
                    selected.length === roomViews.length ? [] : roomViews.map((r) => r.id),
                  )
                }
              >
                {selected.length === roomViews.length ? 'Ninguna' : 'Todas'}
              </Text>
            </Text>
          )}

          <View style={styles.summary}>
            {mascot && (
              <View style={styles.summaryMascot}>
                <Mascot size={34} expression={worst.length > 0 ? 'worried' : 'happy'} />
              </View>
            )}
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.summaryTitle}>Toda la casa · {pct(house)}</Text>
              <Text style={styles.summaryText} numberOfLines={fitLines(1)}>
                {houseLine({ done: houseDone, due: houseDue, worst })}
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
                <Ionicons name="play" size={12} color={colors.onAccent} />
                <Text style={styles.summaryBtnText}>Lo urgente</Text>
              </Pressable>
            )}
          </View>

          {!selecting && roomViews.length > 0 && (
            <View style={{ flexDirection: 'row' }}>
              <Segmented
                label="Cómo ver las habitaciones"
                options={[
                  { value: 'rooms', label: 'Habitaciones' },
                  { value: 'list', label: 'Todas las tareas' },
                ]}
                value={asList ? 'list' : 'rooms'}
                onChange={(v) => setLocal(db, ROOMS_VIEW_KEY, v === 'list' ? 'list' : null)}
              />
            </View>
          )}

          {asList && !selecting ? (
            <RoomTaskList
              rooms={roomViews}
              tasks={views}
              today={today}
              assigneeOf={(t) => rowBadge(t, people)}
              onOpen={(id) =>
                panes
                  ? setPane({ room: null, task: id })
                  : router.push({ pathname: '/tarea/[id]', params: { id } })
              }
              onEdit={(id) => router.push({ pathname: '/tarea/editar', params: { id } })}
              onAdd={(roomId) => router.push({ pathname: '/tarea/nueva', params: { roomId } })}
              onUrgent={(id) => router.push({ pathname: '/habitacion/urgente', params: { id } })}
              firstRef={roomAnchor}
              selected={picked}
              onSelect={pick}
            />
          ) : (
            <View style={styles.list}>
              {roomViews.map((r, i) => {
                const isSelected = selected?.includes(r.id) ?? false;
                const line = roomLine(r, today);
                const urgent = !selecting && r.pending > 0;
                return (
                  <Enter key={r.id} index={i} since={enterSince}>
                    <View
                      style={[
                        styles.row,
                        i > 0 && styles.rowDivider,
                        isSelected && styles.rowSelected,
                      ]}
                    >
                      <Pressable
                        ref={i === 0 ? roomAnchor : undefined}
                        accessibilityRole={selecting ? 'checkbox' : 'button'}
                        accessibilityState={selecting ? { checked: isSelected } : undefined}
                        accessibilityLabel={`${r.name}, ${pct(r.progress)}, ${line.text}`}
                        accessibilityHint={
                          selecting ? undefined : 'Mantén pulsado para elegir varias'
                        }
                        onPress={() =>
                          selecting
                            ? toggle(r.id)
                            : panes
                              ? setPane({ room: r.id, task: null })
                              : router.push({ pathname: '/habitacion/[id]', params: { id: r.id } })
                        }
                        onLongPress={() => toggle(r.id)}
                        style={({ pressed }) => [styles.rowMain, pressed && { opacity: 0.7 }]}
                      >
                        {selecting ? (
                          <Ionicons
                            name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                            size={30}
                            color={isSelected ? colors.primary : colors.textSecondary}
                            style={{ width: 38, textAlign: 'center' }}
                          />
                        ) : (
                          <ProgressRing
                            value={r.progress}
                            color={tone(r.progress)}
                            size={38}
                            stroke={5}
                          />
                        )}
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={styles.rowName} numberOfLines={fitLines(1)}>
                            {r.name}
                          </Text>
                          <Text
                            style={[styles.rowLine, { color: LINE_COLOR[line.tone] }]}
                            numberOfLines={fitLines(1)}
                          >
                            {line.text}
                          </Text>
                        </View>
                        {!urgent && !selecting && (
                          <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
                        )}
                      </Pressable>
                      {urgent && (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Hacer lo urgente en ${r.name}`}
                          hitSlop={4}
                          onPress={() =>
                            router.push({ pathname: '/habitacion/urgente', params: { id: r.id } })
                          }
                          style={({ pressed }) => [styles.play, pressed && { opacity: 0.7 }]}
                        >
                          <Ionicons name="play" size={15} color={colors.primaryDark} />
                        </Pressable>
                      )}
                    </View>
                  </Enter>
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
      </TwoPane>
      {asList && (
        <BulkBar
          selected={picked ?? []}
          onDone={() => setPicked(null)}
          onCancel={() => setPicked(null)}
        />
      )}
      {pull.peek}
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
  content: { padding: spacing.lg, paddingBottom: spacing.xxl * 2, gap: spacing.md },
  subtitle: { fontSize: 13, color: colors.textSecondary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  search: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  selectBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm },
  selectLabel: { fontSize: 15, fontWeight: '600', color: colors.primary },
  summaryHint: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  link: { color: colors.primary, fontWeight: '700' },
  title: {
    fontSize: heading(26),
    lineHeight: heading(31),
    fontFamily: fonts.heading,
    color: colors.ink,
  },
  summary: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  summaryMascot: { width: 34, height: 34 },
  summaryTitle: { fontSize: heading(15), fontFamily: fonts.heading, color: colors.ink },
  summaryText: { fontSize: 12, color: colors.textSecondary },
  summaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  summaryBtnText: { fontSize: 13, fontWeight: '700', color: colors.onAccent },
  // Encima de la barra de pestañas, que ya deja sitio a la de Android.
  bar: {
    padding: spacing.md,
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  list: { backgroundColor: colors.surface, borderRadius: radius.xl, overflow: 'hidden' },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: spacing.sm,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.divider },
  rowSelected: { borderColor: colors.primary, borderRadius: radius.lg },
  rowMain: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
  },
  rowName: { fontSize: 15, fontWeight: '600', color: colors.ink },
  rowLine: { fontSize: 12 },
  play: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  add: {
    minHeight: 48,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addLabel: { fontSize: 15, fontWeight: '600', color: colors.ink },
});
