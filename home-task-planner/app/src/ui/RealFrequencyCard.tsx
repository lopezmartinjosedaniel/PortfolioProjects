import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useLocalSetting } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import { realFrequencyList } from '@/db/realFrequency';
import { startOfWeek } from '@/domain/calendar';
import type { ISODate } from '@/domain/dates';
import { REAL_FREQ_SEEN_KEY } from '@/domain/realFrequency';

import { Button } from './components';
import { ListGroup, ListRow } from './ListGroup';
import { colors, radius, spacing } from './theme';

/**
 * Frecuencia real en Hoy (0.98, FR): una vez por semana, si hay tareas que se hacen con otro
 * ritmo. «Revisar» abre la lista; «Ahora no» la quita hasta la semana que viene.
 */
export function RealFrequencyCard({ today, version }: { today: ISODate; version: unknown }) {
  const seen = useLocalSetting(REAL_FREQ_SEEN_KEY);
  const week = startOfWeek(today);
  const list = useMemo(() => (seen === week ? [] : realFrequencyList(db)), [seen, week, version]);
  if (list.length === 0) return null;
  const n = list.length;
  return (
    <View style={styles.card} accessibilityLiveRegion="polite">
      <Text style={styles.title}>
        {n === 1 ? '1 tarea se hace con otro ritmo' : `${n} tareas se hacen con otro ritmo`}
      </Text>
      <Text style={styles.help}>
        {list
          .slice(0, 2)
          .map((c) => c.title)
          .join(', ')}
        {n > 2 ? '…' : ''}. Ajustarlo hace el reparto más justo.
      </Text>
      <View style={styles.actions}>
        <Button
          label="Revisar"
          onPress={() => {
            setLocal(db, REAL_FREQ_SEEN_KEY, week);
            router.push('/frecuencia');
          }}
        />
        <Button
          label="Ahora no"
          variant="secondary"
          onPress={() => setLocal(db, REAL_FREQ_SEEN_KEY, week)}
          style={{ borderWidth: 0 }}
        />
      </View>
    </View>
  );
}

/** Entrada a «Otro ritmo» en Reparto de la semana y Sugerencias (FR), siempre que haya algo. */
export function RealFrequencyLink({ version }: { version: unknown }) {
  const n = useMemo(() => realFrequencyList(db).length, [version]);
  if (n === 0) return null;
  return (
    <ListGroup>
      <ListRow
        label={n === 1 ? '1 tarea con otro ritmo' : `${n} tareas con otro ritmo`}
        value="Revisar"
        onPress={() => router.push('/frecuencia')}
      />
    </ListGroup>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: { fontSize: 15, fontWeight: '800', color: colors.ink },
  help: { fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
});
