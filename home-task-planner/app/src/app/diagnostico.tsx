import { useEffect, useState } from 'react';
import { FlatList, Share, StyleSheet, Text, View } from 'react-native';

import { isAdmin } from '@/db/admin';
import { db } from '@/db/client';
import { installedVersion } from '@/lib/appUpdate';
import { clearLog, formatLog, readLog, type LogEntry, type LogLevel } from '@/lib/log';
import { currentAccountId } from '@/sync/supabase';
import { Button, Chip, EmptyState } from '@/ui/components';
import { colors, spacing } from '@/ui/theme';

const FILTERS: { value: LogLevel | 'all'; label: string }[] = [
  { value: 'all', label: 'Todo' },
  { value: 'error', label: 'Errores' },
  { value: 'warn', label: 'Avisos' },
  { value: 'info', label: 'Info' },
];

/** Registro de errores y eventos (solo admin, desde el modo de prueba). */
export default function DiagnosticoScreen() {
  const [filter, setFilter] = useState<LogLevel | 'all'>('all');
  const [entries, setEntries] = useState<LogEntry[]>(() => readLog(db));
  // Id de la cuenta de este móvil: para darse de alta como operador (análisis de uso, 0.70).
  const [account, setAccount] = useState<string | null>(null);
  useEffect(() => {
    currentAccountId()
      .then(setAccount)
      .catch(() => setAccount(null));
  }, []);
  if (!isAdmin(db)) {
    return (
      <EmptyState
        title="Solo para el admin"
        body="El registro es para quien creó el hogar y los admins que elija."
      />
    );
  }
  const shown = filter === 'all' ? entries : entries.filter((e) => e.level === filter);

  return (
    <View style={styles.screen}>
      <View style={styles.toolbar}>
        {account && (
          <View style={styles.account}>
            <Text style={styles.accountText} selectable numberOfLines={1}>
              Id de cuenta: {account}
            </Text>
            <Button
              label="Compartir el id"
              variant="secondary"
              onPress={() => void Share.share({ message: account })}
            />
          </View>
        )}
        <View style={styles.chips}>
          {FILTERS.map((f) => (
            <Chip
              key={f.value}
              label={`${f.label}${f.value === 'all' ? '' : ` ${entries.filter((e) => e.level === f.value).length}`}`}
              selected={filter === f.value}
              onPress={() => setFilter(f.value)}
            />
          ))}
        </View>
        <View style={styles.actions}>
          <Button
            label="Compartir"
            style={styles.grow}
            onPress={() =>
              void Share.share({
                message: formatLog(shown, `Registro de Hogarín ${installedVersion()}`),
              })
            }
          />
          <Button
            label="Actualizar"
            variant="secondary"
            style={styles.grow}
            onPress={() => setEntries(readLog(db))}
          />
          <Button
            label="Borrar"
            variant="secondary"
            style={styles.grow}
            onPress={() => {
              clearLog(db);
              setEntries([]);
            }}
          />
        </View>
      </View>
      <FlatList
        data={shown}
        keyExtractor={(e) => String(e.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<EmptyState title="Nada registrado" body="Aquí saldrán los errores." />}
        renderItem={({ item }) => <Row entry={item} />}
      />
    </View>
  );
}

const LEVEL_COLOR: Record<string, string> = {
  error: colors.danger,
  warn: colors.warningText,
  info: colors.textSecondary,
};

function Row({ entry }: { entry: LogEntry }) {
  const [open, setOpen] = useState(false);
  const time = new Date(entry.at).toLocaleString('es-ES');
  return (
    <View style={styles.row}>
      <Text style={[styles.meta, { color: LEVEL_COLOR[entry.level] }]}>
        {entry.level.toUpperCase()} · {entry.source} · {time}
      </Text>
      <Text
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={styles.message}
        onPress={() => setOpen(!open)}
      >
        {entry.message}
      </Text>
      {entry.detail &&
        (open ? (
          <Text style={styles.detail} selectable>
            {entry.detail}
          </Text>
        ) : (
          <Text accessibilityRole="button" style={styles.more} onPress={() => setOpen(true)}>
            Ver detalle
          </Text>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  account: { gap: spacing.xs },
  accountText: { fontSize: 12, fontFamily: 'monospace', color: colors.textSecondary },
  screen: { flex: 1, backgroundColor: colors.background },
  toolbar: {
    padding: spacing.lg,
    gap: spacing.sm,
    borderBottomWidth: 1,
    borderColor: colors.divider,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm },
  grow: { flex: 1 },
  list: { padding: spacing.lg, gap: spacing.md, paddingBottom: 60 },
  row: { gap: 2, borderBottomWidth: 1, borderColor: colors.divider, paddingBottom: spacing.sm },
  meta: { fontSize: 12, fontWeight: '700' },
  message: { fontSize: 14, color: colors.ink },
  more: { fontSize: 12, color: colors.primaryDark },
  detail: { fontSize: 12, lineHeight: 16, color: colors.inkMuted, fontFamily: 'monospace' },
});
