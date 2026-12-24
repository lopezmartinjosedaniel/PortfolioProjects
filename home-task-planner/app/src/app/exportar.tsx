import Ionicons from '@expo/vector-icons/Ionicons';
import { track } from '@/lib/usage';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { exportCounts, type ExportFormat } from '@/domain/exportData';
import { exportTables, shareExport } from '@/lib/privacy';
import { Button } from '@/ui/components';
import { ListGroup } from '@/ui/ListGroup';
import { Segmented } from '@/ui/Segmented';
import { colors, spacing } from '@/ui/theme';

/**
 * Exportar mis datos (0.66, aprobada en el lienzo): un archivo legible (hoja de cálculo o JSON)
 * para leerlo o llevarlo a otra app. Para volver a cargarlo en Hogarín está la copia.
 */
export default function Exportar() {
  const [format, setFormat] = useState<ExportFormat>('csv');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const counts = useMemo(() => exportCounts(exportTables()), []);

  const share = async () => {
    setBusy(true);
    setError(null);
    try {
      await shareExport(format);
      track('datos.exportados');
    } catch {
      setError('No se ha podido crear el archivo. Vuelve a probar.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.help}>
          Un archivo para leer o llevar a otra app. Para volver a cargarlo en Hogarín, usa la copia
          de seguridad.
        </Text>
        <Segmented
          label="Formato"
          value={format}
          onChange={setFormat}
          options={[
            { value: 'csv', label: 'Hoja de cálculo (CSV)' },
            { value: 'json', label: 'JSON' },
          ]}
        />
        <ListGroup title="Qué incluye">
          {counts.map((c) => (
            <View
              key={c.label}
              style={styles.row}
              accessible
              accessibilityLabel={`${c.label}: ${c.count}`}
            >
              <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
              <Text style={styles.label}>{c.label}</Text>
              <Text style={styles.count}>{c.count.toLocaleString('es-ES')}</Text>
            </View>
          ))}
        </ListGroup>
        <Text style={styles.help}>
          También van las personas del hogar (solo el nombre). No van tu código de recuperación ni
          los ajustes de este móvil.
        </Text>
        {error && <Text style={styles.error}>{error}</Text>}
        <Button
          label={busy ? 'Preparando…' : 'Exportar y compartir…'}
          disabled={busy}
          onPress={() => void share()}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 60, gap: spacing.md },
  help: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  label: { flex: 1, fontSize: 15, color: colors.ink },
  count: { fontSize: 14, color: colors.textSecondary },
  error: { fontSize: 13, color: colors.dangerText },
});
