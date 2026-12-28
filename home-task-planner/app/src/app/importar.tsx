import { getDocumentAsync } from 'expo-document-picker';
import { readAsStringAsync } from 'expo-file-system/legacy';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput } from 'react-native';

import { db } from '@/db/client';
import { useHousehold, useRooms } from '@/db/hooks';
import { existingTasks, importTasks, undoImport } from '@/db/importTasks';
import {
  isDuplicate,
  parseTaskCsv,
  parseTaskList,
  type ImportItem,
  type ImportResult,
} from '@/domain/importTasks';
import { quickWhenLabel } from '@/domain/quickAdd';
import { useToday } from '@/lib/useToday';
import { Button, FieldLabel } from '@/ui/components';
import { ListGroup, ListRow } from '@/ui/ListGroup';
import { OptionSheet } from '@/ui/OptionSheet';
import { colors, radius, spacing } from '@/ui/theme';
import { showUndo } from '@/ui/undoToast';

/**
 * Importar tareas (0.95, QD1): pegar una lista o elegir un CSV; se revisa lo que entiende y se
 * crea de una vez, con «Deshacer».
 */
export default function Importar() {
  const today = useToday();
  const { household } = useHousehold();
  const rooms = useRooms();
  const [text, setText] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [excluded, setExcluded] = useState<Set<number>>(new Set());
  const [fallback, setFallback] = useState<string | null>(null);
  const [roomSheet, setRoomSheet] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fallbackId = fallback ?? rooms[0]?.id ?? '';
  const roomName = (item: ImportItem) =>
    item.newRoom
      ? `${item.newRoom} (nueva)`
      : (rooms.find((r) => r.id === item.roomId)?.name ?? '');

  const existing = useMemo(() => (result ? existingTasks(db) : []), [result]);
  const dupes = useMemo(
    () => new Set((result?.items ?? []).flatMap((it, i) => (isDuplicate(it, existing) ? [i] : []))),
    [result, existing],
  );

  const review = (r: ImportResult) => {
    setError(r.items.length ? null : 'No se ha encontrado ninguna tarea.');
    if (!r.items.length) return;
    setResult(r);
    // Las que ya existen empiezan sin elegir.
    const ex = existingTasks(db);
    setExcluded(new Set(r.items.flatMap((it, i) => (isDuplicate(it, ex) ? [i] : []))));
  };

  const pickCsv = async () => {
    const picked = await getDocumentAsync({
      type: ['text/csv', 'text/comma-separated-values', 'text/plain', '*/*'],
      copyToCacheDirectory: true,
    });
    if (picked.canceled || !picked.assets?.[0]) return;
    try {
      const content = await readAsStringAsync(picked.assets[0].uri);
      review(parseTaskCsv(content.slice(0, 500_000), today, rooms, fallbackId));
    } catch {
      setError('No se ha podido leer el archivo.');
    }
  };

  if (!household || rooms.length === 0) return null;

  if (!result) {
    return (
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.help}>
          Pega tu lista: una tarea por línea. Puedes poner la habitación delante con dos puntos y
          cada cuánto detrás, por ejemplo «Baño: limpiar el váter cada semana».
        </Text>
        <FieldLabel>Lista</FieldLabel>
        <TextInput
          accessibilityLabel="Lista de tareas"
          multiline
          value={text}
          onChangeText={setText}
          maxLength={20_000}
          placeholder={'Cocina: fregar a diario\nCambiar las sábanas cada 15 días'}
          placeholderTextColor={colors.textSecondary}
          style={styles.area}
        />
        <ListGroup>
          <ListRow
            label="Las que no dicen habitación"
            value={rooms.find((r) => r.id === fallbackId)?.name}
            onPress={() => setRoomSheet(true)}
          />
        </ListGroup>
        {error && <Text style={styles.error}>{error}</Text>}
        <Button
          label="Ver qué entiende"
          disabled={!text.trim()}
          onPress={() => review(parseTaskList(text, today, rooms, fallbackId))}
        />
        <Button label="Elegir un archivo CSV" variant="secondary" onPress={() => void pickCsv()} />
        <Text style={styles.help}>
          Vale el CSV que exporta Hogarín (Ajustes › Exportar) o una hoja de cálculo con columnas
          como Tarea, Habitación y Cada (días).
        </Text>
        <OptionSheet<string>
          visible={roomSheet}
          title="Las que no dicen habitación"
          options={rooms.map((r) => ({ value: r.id, label: r.name }))}
          value={fallbackId}
          onPick={(id) => {
            setFallback(id);
            setRoomSheet(false);
          }}
          onClose={() => setRoomSheet(false)}
        />
      </ScrollView>
    );
  }

  const chosen = result.items.filter((_, i) => !excluded.has(i));
  const toggle = (i: number) =>
    setExcluded((s) => {
      const next = new Set(s);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  const create = () => {
    const now = new Date();
    const done = importTasks(db, chosen, household.id, today, now);
    const n = done.taskIds.length;
    showUndo(n === 1 ? '1 tarea importada' : `${n} tareas importadas`, () =>
      undoImport(db, done, new Date()),
    );
    router.back();
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.help}>
        {result.items.length === 1 ? '1 tarea' : `${result.items.length} tareas`}. Toca una para
        quitarla o volver a ponerla.
        {result.skipped ? ` ${result.skipped} líneas no se han podido leer.` : ''}
      </Text>
      <ListGroup title="Se crearán">
        {result.items.map((item, i) => {
          const off = excluded.has(i);
          const when = quickWhenLabel(
            { ...item, roomId: item.roomId, frequencyDays: item.frequencyDays },
            today,
          );
          const notes = [
            dupes.has(i) ? 'ya hay una parecida' : null,
            item.guessed ? 'sin «cada…»: la habitual' : null,
          ].filter(Boolean);
          return (
            <ListRow
              key={i}
              label={off ? `${item.title} · no se creará` : item.title}
              value={`${roomName(item)} · ${when}${notes.length ? ` (${notes.join(', ')})` : ''}`}
              onPress={() => toggle(i)}
            />
          );
        })}
      </ListGroup>
      <Button
        label={chosen.length === 1 ? 'Crear 1 tarea' : `Crear ${chosen.length} tareas`}
        disabled={chosen.length === 0}
        onPress={create}
      />
      <Button label="Volver a la lista" variant="secondary" onPress={() => setResult(null)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  help: { fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  error: { fontSize: 14, color: colors.danger },
  area: {
    minHeight: 180,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 14,
    fontSize: 16,
    color: colors.ink,
    textAlignVertical: 'top',
  },
});
