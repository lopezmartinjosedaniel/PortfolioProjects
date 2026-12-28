import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { deleteExtraWork, restoreExtraWork } from '@/db/extraWork';
import { useExtraWork, useMembers } from '@/db/hooks';
import { addDays, formatShortDay } from '@/domain/dates';
import { EXTRA_KINDS, extraByMember } from '@/domain/extraWork';
import { durationLabel } from '@/domain/weekPlan';
import { useToday } from '@/lib/useToday';
import { syncSoon } from '@/sync/manager';
import { Button, Card, EmptyState, SectionTitle } from '@/ui/components';
import { colors, spacing } from '@/ui/theme';
import { showUndo } from '@/ui/undoToast';

/** Días que se ven en la lista. */
const DAYS = 30;

/**
 * Lo que no se ve (0.99, QE1): lo apuntado con «Ya lo hice» en los últimos 30 días, por persona,
 * con la opción de quitar lo apuntado por error.
 */
export default function NoSeVe() {
  const today = useToday();
  const from = addDays(today, -(DAYS - 1));
  const rows = useExtraWork(from, today);
  const people = useMembers();
  const name = (id: string) => people.find((p) => p.id === id)?.name ?? 'Alguien';
  const totals = extraByMember(rows, from, today);
  const emoji = (k: string | null) => EXTRA_KINDS.find((x) => x.id === k)?.emoji ?? '✨';

  const remove = (id: string, title: string) => {
    deleteExtraWork(db, id, new Date());
    syncSoon(300);
    showUndo(`Quitado: «${title}»`, () => {
      restoreExtraWork(db, id, new Date());
      syncSoon(300);
    });
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.help}>
        Llamadas, citas, papeles, pensar el menú… Lo que no era una tarea también es trabajo: cuenta
        en la carga del reparto. Últimos {DAYS} días.
      </Text>
      <Button label="Apuntar algo" onPress={() => router.push('/ya-lo-hice')} />
      {rows.length === 0 ? (
        <EmptyState
          title="Nada apuntado todavía"
          body="Desde «Añadir › Ya lo hice» en Hoy, en dos toques."
        />
      ) : (
        <>
          {people.length > 1 && (
            <Card style={{ gap: spacing.xs }}>
              {people.map((p) => (
                <Text key={p.id} style={styles.body}>
                  {p.name}: {durationLabel(totals.get(p.id)?.minutes ?? 0)}
                </Text>
              ))}
            </Card>
          )}
          <SectionTitle>Apuntado</SectionTitle>
          <Card style={{ gap: spacing.sm }}>
            {rows.map((r) => (
              <View key={r.id} style={styles.row}>
                <Text style={styles.emoji}>{emoji(r.category)}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.body}>{r.title}</Text>
                  <Text style={styles.help}>
                    {formatShortDay(r.doneOn)} · {durationLabel(r.minutes)}
                    {people.length > 1 ? ` · ${name(r.memberId)}` : ''}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Quitar «${r.title}»`}
                  onPress={() => remove(r.id, r.title)}
                  hitSlop={8}
                >
                  <Text style={styles.remove}>Quitar</Text>
                </Pressable>
              </View>
            ))}
          </Card>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  emoji: { fontSize: 18 },
  body: { fontSize: 15, color: colors.ink },
  help: { fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  remove: { fontSize: 14, fontWeight: '700', color: colors.danger },
});
