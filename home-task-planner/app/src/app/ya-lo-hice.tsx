import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { addExtraWork, deleteExtraWork } from '@/db/extraWork';
import { useMe, useMembers } from '@/db/hooks';
import {
  EXTRA_EXAMPLES,
  EXTRA_KINDS,
  EXTRA_MINUTES,
  EXTRA_TITLE_MAX,
  extraProblem,
  guessExtraKind,
  type ExtraKind,
} from '@/domain/extraWork';
import { durationLabel } from '@/domain/weekPlan';
import { useToday } from '@/lib/useToday';
import { syncSoon } from '@/sync/manager';
import { Button, Chip, FieldLabel, TextField } from '@/ui/components';
import { colors, spacing } from '@/ui/theme';
import { showUndo } from '@/ui/undoToast';

/**
 * «Ya lo hice» (0.99, lienzo de UX 34, QE1 A): algo hecho que no era una tarea, con qué fue,
 * cuánto llevó y de qué tipo. No crea una tarea; cuenta en la carga del reparto y sale en el
 * resumen semanal como «Lo que no se ve».
 */
export default function YaLoHice() {
  const today = useToday();
  const me = useMe();
  const people = useMembers();
  const [title, setTitle] = useState('');
  const [minutes, setMinutes] = useState<number>(15);
  const [kind, setKind] = useState<ExtraKind | null>(null);
  const [who, setWho] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shownKind = kind ?? (title.trim() ? guessExtraKind(title) : null);
  const memberId = who ?? me?.id ?? null;

  const save = () => {
    const input = { title, minutes, kind: shownKind ?? 'otro' };
    const problem = extraProblem(input);
    if (problem || !memberId) {
      setError(problem ?? 'No sabemos quién eres en este hogar.');
      return;
    }
    const id = addExtraWork(db, { ...input, memberId, doneOn: today }, new Date());
    syncSoon(300);
    showUndo(`Apuntado: «${title.trim()}» · ${durationLabel(minutes)}`, () => {
      deleteExtraWork(db, id, new Date());
      syncSoon(300);
    });
    router.back();
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.help}>
        Algo que no era una tarea: una llamada, una cita, pensar el menú, pedir un presupuesto.
        Cuenta en la carga de la semana, aunque no se vea.
      </Text>
      <TextField
        label="¿Qué has hecho?"
        value={title}
        onChangeText={(v) => {
          setTitle(v);
          setError(null);
        }}
        placeholder={EXTRA_EXAMPLES[0]}
        maxLength={EXTRA_TITLE_MAX}
      />
      <View style={{ gap: spacing.sm }}>
        <FieldLabel>Cuánto te llevó</FieldLabel>
        <View style={styles.chips}>
          {EXTRA_MINUTES.map((m) => (
            <Chip
              key={m}
              label={durationLabel(m)}
              selected={minutes === m}
              onPress={() => setMinutes(m)}
            />
          ))}
        </View>
      </View>
      <View style={{ gap: spacing.sm }}>
        <FieldLabel>Tipo</FieldLabel>
        <View style={styles.chips}>
          {EXTRA_KINDS.map((k) => (
            <Chip
              key={k.id}
              label={`${k.emoji} ${k.label}`}
              selected={shownKind === k.id}
              onPress={() => setKind(k.id)}
            />
          ))}
        </View>
      </View>
      {people.length > 1 && (
        <View style={{ gap: spacing.sm }}>
          <FieldLabel>Quién</FieldLabel>
          <View style={styles.chips}>
            {people.map((p) => (
              <Chip
                key={p.id}
                label={p.isMe ? `${p.name} (tú)` : p.name}
                selected={memberId === p.id}
                onPress={() => setWho(p.id)}
              />
            ))}
          </View>
        </View>
      )}
      {error && <Text style={styles.error}>{error}</Text>}
      <Button label="Apuntar" onPress={save} disabled={!title.trim()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  help: { fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  error: { fontSize: 13, color: colors.danger, fontWeight: '700' },
});
