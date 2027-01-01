import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { addAppliance, applianceTasks } from '@/db/appliances';
import { db } from '@/db/client';
import { useAppliances, useRooms, useTaskViews } from '@/db/hooks';
import {
  APPLIANCE_CATALOG,
  defaultRoom,
  kindOf,
  warrantyState,
  type ApplianceKind,
} from '@/domain/appliances';
import { formatDateWithYear } from '@/domain/dates';
import { frequencyLabel } from '@/domain/schedule';
import { useToday } from '@/lib/useToday';
import { ApplianceForm, type ApplianceDraft } from '@/ui/ApplianceForm';
import { Button, Card, EmptyState } from '@/ui/components';
import { colors, radius, spacing } from '@/ui/theme';

type IconName = keyof typeof Ionicons.glyphMap;

/**
 * Mantenimiento (0.98, lienzo de UX 32, MA1 A): los aparatos de la casa con sus revisiones. Se
 * añade uno del catálogo y Hogarín crea sus tareas; la ficha (marca, garantía…) es opcional.
 */
export default function Mantenimiento() {
  const today = useToday();
  const { views } = useTaskViews(today);
  const list = useAppliances();
  const rooms = useRooms();
  const [kind, setKind] = useState<ApplianceKind | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<ApplianceDraft | null>(null);
  const viewOf = new Map(views.map((v) => [v.id, v]));

  if (adding && kind && draft) {
    return (
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.kickerRow}>
          <Ionicons name={kind.icon as IconName} size={16} color={colors.textSecondary} />
          <Text style={styles.kicker}>{kind.name}</Text>
        </View>
        {kind.tasks.length > 0 && (
          <Card style={{ gap: spacing.xs }}>
            <Text style={styles.label}>CREA ESTAS TAREAS</Text>
            {kind.tasks.map((t) => (
              <View key={t.title} style={styles.taskRow}>
                <Text style={styles.item}>{t.title}</Text>
                <Text style={styles.help}>{frequencyLabel(t.frequencyDays)}</Text>
              </View>
            ))}
            <Text style={styles.help}>Se pueden cambiar o quitar como cualquier tarea.</Text>
          </Card>
        )}
        <ApplianceForm draft={draft} onChange={setDraft} rooms={rooms} today={today} />
        <Button
          label={`Añadir ${draft.name.trim() || kind.name}`}
          disabled={!draft.roomId || !draft.name.trim()}
          onPress={() => {
            const id = addAppliance(db, {
              kind: kind.id,
              ...draft,
              roomId: draft.roomId!,
              today,
              now: new Date(),
            });
            setAdding(false);
            setKind(null);
            if (kind.tasks.length === 0) router.push({ pathname: '/aparato', params: { id } });
          }}
        />
        <Button label="Cancelar" variant="secondary" onPress={() => setAdding(false)} />
      </ScrollView>
    );
  }

  if (adding) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.help}>Elige un aparato: Hogarín crea sus revisiones.</Text>
        <View style={styles.grid}>
          {APPLIANCE_CATALOG.map((k) => (
            <Pressable
              key={k.id}
              accessibilityRole="button"
              accessibilityLabel={k.name}
              onPress={() => {
                setKind(k);
                setDraft({
                  name: k.id === 'otro' ? '' : k.name,
                  roomId: defaultRoom(k, rooms),
                  brand: '',
                  model: '',
                  boughtOn: null,
                  warrantyUntil: null,
                  note: '',
                });
              }}
              style={({ pressed }) => [styles.tile, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name={k.icon as IconName} size={26} color={colors.primaryDark} />
              <Text style={styles.tileText}>{k.name}</Text>
            </Pressable>
          ))}
        </View>
        <Button label="Cancelar" variant="secondary" onPress={() => setAdding(false)} />
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.help}>
        Aparatos de casa con sus revisiones. Sus tareas salen en Hoy cuando tocan.
      </Text>
      {list.length === 0 && (
        <EmptyState
          title="Sin aparatos todavía"
          body="Añade la caldera, la lavadora o la campana y Hogarín se acuerda de sus revisiones."
        />
      )}
      {list.map((a) => {
        const k = kindOf(a.kind);
        const warranty = warrantyState(a.warrantyUntil, today);
        const own = applianceTasks(db, a.id);
        return (
          <Pressable
            key={a.id}
            accessibilityRole="button"
            accessibilityLabel={`${a.name}, ${own.length === 1 ? '1 tarea' : `${own.length} tareas`}`}
            onPress={() => router.push({ pathname: '/aparato', params: { id: a.id } })}
            style={({ pressed }) => [styles.card, pressed && { opacity: 0.8 }]}
          >
            <View style={styles.head}>
              <Ionicons name={k.icon as IconName} size={26} color={colors.primaryDark} />
              <View style={{ flex: 1 }}>
                <Text style={styles.strong}>{a.name}</Text>
                {(a.brand || a.model) && (
                  <Text style={styles.help}>{[a.brand, a.model].filter(Boolean).join(' · ')}</Text>
                )}
              </View>
              <Text style={styles.help}>›</Text>
            </View>
            {warranty === 'soon' && a.warrantyUntil && (
              <Text style={styles.warn}>
                ⏳ La garantía acaba el {formatDateWithYear(a.warrantyUntil)}
              </Text>
            )}
            {own.map((t) => {
              const v = viewOf.get(t.id);
              return (
                <View key={t.id} style={styles.taskRow}>
                  <Text style={styles.item}>{t.title}</Text>
                  <Text style={styles.help}>
                    {v?.due && v.due <= today ? 'Hoy' : frequencyLabel(t.frequencyDays)}
                  </Text>
                </View>
              );
            })}
          </Pressable>
        );
      })}
      <Button label="+ Añadir aparato" onPress={() => setAdding(true)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 60 },
  help: { fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  strong: { fontSize: 15, fontWeight: '700', color: colors.ink },
  kicker: { fontSize: 20, fontWeight: '800', color: colors.ink },
  label: { fontSize: 12, fontWeight: '800', letterSpacing: 0.8, color: colors.primary },
  item: { flex: 1, fontSize: 14, color: colors.ink },
  warn: { fontSize: 13, fontWeight: '700', color: colors.warningText },
  taskRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 28 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    width: '31%',
    minHeight: 84,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tileText: { fontSize: 13, textAlign: 'center', color: colors.ink },
});
