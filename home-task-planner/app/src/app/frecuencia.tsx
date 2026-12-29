import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useTaskViews } from '@/db/hooks';
import {
  applyRealFrequency,
  dismissRealFrequency,
  realFrequencyList,
  type RealFreqResult,
} from '@/db/realFrequency';
import { changeLabel, realLabel } from '@/domain/realFrequency';
import { useToday } from '@/lib/useToday';
import { Button, Card, EmptyState } from '@/ui/components';
import { colors, spacing } from '@/ui/theme';
import { showUndo } from '@/ui/undoToast';

/**
 * Otro ritmo (0.98, lienzo de UX 33, FR): las tareas que se hacen de verdad con otra frecuencia.
 * Se marcan las que cambiar; al aplicar se recalcula el reparto y se ve la carga de cada uno.
 */
export default function Frecuencia() {
  const today = useToday();
  const { views } = useTaskViews(today);
  const list = useMemo(() => realFrequencyList(db), [views]);
  const [off, setOff] = useState<string[]>([]);
  const [result, setResult] = useState<RealFreqResult | null>(null);
  const chosen = list.filter((c) => !off.includes(c.id));

  if (result) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.strong}>
          {result.applied === 1 ? '1 tarea cambiada' : `${result.applied} tareas cambiadas`}
          {result.loads.length ? ' y reparto recalculado' : ''}
        </Text>
        {result.loads.length > 0 && (
          <Card style={{ gap: spacing.sm }}>
            <Text style={styles.help}>Minutos de esta semana de cada persona:</Text>
            {result.loads.map((l) => (
              <View key={l.memberId} style={styles.loadRow}>
                <Text style={styles.item}>{l.name}</Text>
                <Text style={styles.strong}>
                  {l.before} → {l.after} min
                </Text>
              </View>
            ))}
          </Card>
        )}
        <Button label="Listo" onPress={() => router.back()} />
        <Button
          label="Deshacer"
          variant="secondary"
          onPress={() => {
            result.undo();
            router.back();
          }}
        />
      </ScrollView>
    );
  }

  if (list.length === 0) {
    return (
      <EmptyState
        title="Todo va a su ritmo"
        body="Cuando una tarea se haga más o menos a menudo de lo puesto (con al menos 4 veces hechas), saldrá aquí."
      />
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.help}>
        Según las últimas veces que se hicieron. Al cambiarlas se recalcula el reparto de la semana.
      </Text>
      {list.map((c) => {
        const on = !off.includes(c.id);
        return (
          <Pressable
            key={c.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            onPress={() => setOff(on ? [...off, c.id] : off.filter((x) => x !== c.id))}
            style={styles.check}
          >
            <Ionicons
              name={on ? 'checkbox' : 'square-outline'}
              size={24}
              color={on ? colors.primary : colors.textSecondary}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.strong}>{c.title}</Text>
              <Text style={styles.help}>
                {realLabel(c.real)} · {changeLabel(c)}
              </Text>
            </View>
          </Pressable>
        );
      })}
      <Button
        label="Cambiar y recalcular el reparto"
        disabled={chosen.length === 0}
        onPress={() => {
          const r = applyRealFrequency(db, chosen, today, new Date());
          if (r.loads.length) setResult(r);
          else {
            showUndo(
              r.applied === 1 ? '1 tarea cambiada' : `${r.applied} tareas cambiadas`,
              r.undo,
            );
            router.back();
          }
        }}
      />
      <Button
        label="Dejarlas así"
        variant="secondary"
        disabled={chosen.length === 0}
        onPress={() => {
          dismissRealFrequency(db, chosen);
          router.back();
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 60 },
  help: { fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  strong: { fontSize: 15, fontWeight: '700', color: colors.ink },
  item: { flex: 1, fontSize: 14, color: colors.ink },
  check: { flexDirection: 'row', gap: spacing.md, alignItems: 'center', minHeight: 48 },
  loadRow: { flexDirection: 'row', alignItems: 'center', minHeight: 28 },
});
