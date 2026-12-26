import { StyleSheet, Text, View } from 'react-native';

import { SKIP_LABEL, skipStats, type SkipRecord, type SkipReason } from '@/domain/skips';

import { Button, Card, ProgressBar } from './components';
import { colors, spacing, fitLines } from './theme';

const COLOR: Record<SkipReason, string> = {
  no_time: colors.urgencyMid,
  not_needed: colors.primary,
  other: colors.vacation,
};

/**
 * Tareas eliminadas de Hoy en el periodo (0.44): cuántas por motivo, las que más y un consejo
 * para cada una que se repite, con un botón para cambiarla (o ver el reparto).
 */
export function SkipStats({
  records,
  onEdit,
  onReparto,
}: {
  records: SkipRecord[];
  onEdit: (taskId: string) => void;
  /** Sin él (hogar de una persona), el consejo de «sin tiempo» también abre la tarea. */
  onReparto?: () => void;
}) {
  const s = skipStats(records);
  if (s.total === 0) {
    return (
      <Card>
        <Text style={styles.help}>
          No se ha eliminado ninguna tarea de Hoy en este periodo. Se hace desde el menú «⋯» de cada
          tarea.
        </Text>
      </Card>
    );
  }
  const main = s.reasons[0];
  return (
    <Card style={{ gap: spacing.md }}>
      <Text style={styles.lead}>
        {s.total} {s.total === 1 ? 'eliminada' : 'eliminadas'}. El motivo que más:{' '}
        <Text style={styles.strong}>{SKIP_LABEL[main.reason]}</Text> ({main.count}).
      </Text>
      <View style={{ gap: spacing.sm }}>
        {s.reasons.map((r) => (
          <View
            key={r.reason}
            style={{ gap: 4 }}
            accessible
            accessibilityLabel={`${SKIP_LABEL[r.reason]}: ${r.count} de ${s.total}`}
          >
            <View style={styles.row}>
              <Text style={styles.label}>{SKIP_LABEL[r.reason]}</Text>
              <Text style={styles.value}>{r.count}</Text>
            </View>
            <ProgressBar value={r.count / s.total} color={COLOR[r.reason]} />
          </View>
        ))}
      </View>

      <Text style={styles.sub}>Las que más se eliminan</Text>
      {s.top.slice(0, 5).map((t) => (
        <View key={t.taskId} style={styles.row}>
          <Text style={[styles.label, { flex: 1 }]} numberOfLines={fitLines(1)}>
            {t.title}
          </Text>
          <Text style={styles.value}>
            {t.count} · {SKIP_LABEL[t.reason]}
          </Text>
        </View>
      ))}

      {s.advice.length > 0 && <Text style={styles.sub}>Qué cambiar</Text>}
      {s.advice.slice(0, 3).map((a) => (
        <View key={a.taskId} style={styles.advice}>
          <Text style={styles.adviceText}>{a.text}</Text>
          {a.action === 'reparto' && onReparto ? (
            <Button label="Ver el reparto" variant="secondary" onPress={onReparto} />
          ) : (
            <Button label="Cambiar la tarea" variant="secondary" onPress={() => onEdit(a.taskId)} />
          )}
        </View>
      ))}

      {s.notes.length > 0 && (
        <>
          <Text style={styles.sub}>Lo que se ha escrito en «Otra»</Text>
          {s.notes.slice(0, 5).map((n, i) => (
            <Text key={i} style={styles.help}>
              «{n}»
            </Text>
          ))}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  lead: { fontSize: 15, lineHeight: 21, color: colors.ink },
  strong: { fontWeight: '700' },
  sub: { fontSize: 13, fontWeight: '700', color: colors.textSecondary, marginTop: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { fontSize: 14, fontWeight: '600', color: colors.ink },
  value: { fontSize: 14, fontWeight: '700', color: colors.ink, marginLeft: 'auto' },
  help: { fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  advice: {
    gap: spacing.sm,
    backgroundColor: colors.warningSoft,
    borderRadius: 12,
    padding: spacing.md,
  },
  adviceText: { fontSize: 14, lineHeight: 20, color: colors.ink },
});
