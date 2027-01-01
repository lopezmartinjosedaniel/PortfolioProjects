import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { applianceTasks, deleteAppliance, updateAppliance } from '@/db/appliances';
import { db } from '@/db/client';
import { useAppliances, useRooms, useTaskViews } from '@/db/hooks';
import { kindOf, warrantyState } from '@/domain/appliances';
import { formatDateWithYear } from '@/domain/dates';
import { frequencyLabel } from '@/domain/schedule';
import { useToday } from '@/lib/useToday';
import { ApplianceForm, type ApplianceDraft } from '@/ui/ApplianceForm';
import { Button, EmptyState, FieldLabel } from '@/ui/components';
import { alertSheet } from '@/ui/confirm';
import { colors, spacing } from '@/ui/theme';

/** Ficha de un aparato (0.98, MA): sus tareas, marca, modelo, garantía y nota. */
export default function Aparato() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const today = useToday();
  const { views } = useTaskViews(today);
  const rooms = useRooms();
  const appliance = useAppliances().find((a) => a.id === id);
  const [draft, setDraft] = useState<ApplianceDraft | null>(null);

  if (!appliance)
    return <EmptyState title="Aparato no encontrado" body="Puede que lo hayan quitado." />;
  const own = applianceTasks(db, appliance.id);
  // `views` vuelve a pintar la ficha cuando cambian las tareas.
  void views;
  const current: ApplianceDraft = draft ?? {
    name: appliance.name,
    roomId: appliance.roomId,
    brand: appliance.brand ?? '',
    model: appliance.model ?? '',
    boughtOn: appliance.boughtOn,
    warrantyUntil: appliance.warrantyUntil,
    note: appliance.note ?? '',
  };
  const warranty = warrantyState(appliance.warrantyUntil, today);

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons
          name={kindOf(appliance.kind).icon as keyof typeof Ionicons.glyphMap}
          size={16}
          color={colors.textSecondary}
        />
        <Text style={styles.kicker}>{appliance.name}</Text>
      </View>
      {appliance.warrantyUntil && (
        <Text style={[styles.help, warranty === 'soon' && styles.warn]}>
          {warranty === 'over'
            ? `Garantía acabada el ${formatDateWithYear(appliance.warrantyUntil)}`
            : `Garantía hasta el ${formatDateWithYear(appliance.warrantyUntil)}`}
        </Text>
      )}
      <FieldLabel>Sus tareas</FieldLabel>
      {own.length === 0 && (
        <Text style={styles.help}>
          Ninguna todavía. Puedes crear las que quieras en su habitación, desde Casa.
        </Text>
      )}
      {own.map((t) => (
        <Pressable
          key={t.id}
          accessibilityRole="button"
          accessibilityLabel={`${t.title}, ${frequencyLabel(t.frequencyDays)}`}
          onPress={() => router.push(`/tarea/${t.id}`)}
          style={styles.taskRow}
        >
          <Text style={styles.item}>{t.title}</Text>
          <Text style={styles.help}>{frequencyLabel(t.frequencyDays)} ›</Text>
        </Pressable>
      ))}
      <ApplianceForm draft={current} onChange={setDraft} rooms={rooms} today={today} />
      <Button
        label="Guardar"
        disabled={!draft || !current.name.trim()}
        onPress={() => {
          updateAppliance(db, appliance.id, current, new Date());
          setDraft(null);
        }}
      />
      <Button
        label="Quitar aparato"
        variant="secondary"
        onPress={() =>
          alertSheet(
            `Quitar «${appliance.name}»`,
            own.length ? '¿Y sus tareas? Se pueden recuperar desde Eliminadas.' : '',
            [
              { text: 'Cancelar', style: 'cancel' },
              ...(own.length
                ? [
                    {
                      text: 'Dejar las tareas',
                      onPress: () => {
                        deleteAppliance(db, appliance.id, new Date(), false);
                        router.back();
                      },
                    },
                  ]
                : []),
              {
                text: own.length ? 'Quitar también las tareas' : 'Quitar',
                style: 'destructive' as const,
                onPress: () => {
                  deleteAppliance(db, appliance.id, new Date(), true);
                  router.back();
                },
              },
            ],
          )
        }
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 60 },
  help: { fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  warn: { fontWeight: '700', color: colors.warningText },
  kicker: { fontSize: 20, fontWeight: '800', color: colors.ink },
  item: { flex: 1, fontSize: 14, color: colors.ink },
  taskRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
});
