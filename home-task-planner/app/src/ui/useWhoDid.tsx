import { useState } from 'react';
import { Alert, StyleSheet, Text } from 'react-native';

import { db } from '@/db/client';
import { changeCompletion, changeDoneBy } from '@/db/history';
import { toISODate } from '@/domain/dates';
import type { DoneDraft, Person } from '@/domain/whoDid';

import { BottomSheet } from './BottomSheet';
import { DoneEditor } from './DoneEditor';
import { colors, spacing } from './theme';

type Target = {
  completionId: string;
  title: string;
  current: string[];
  onDone?: (completionId: string, memberIds: string[]) => void;
};

/**
 * Guarda lo editado de una tarea hecha (0.37.1). Si falla, lo dice en vez de no hacer nada.
 * Devuelve el id del registro (cambia al cambiar quién la hizo) o null si no se pudo.
 */
export function saveDone(completionId: string, draft: DoneDraft): string | null {
  try {
    const now = new Date();
    const today = toISODate(now);
    return draft.minutes === undefined
      ? changeDoneBy(db, completionId, draft.memberIds, today, now)
      : changeCompletion(
          db,
          completionId,
          { memberIds: draft.memberIds, minutes: draft.minutes },
          today,
          now,
        );
  } catch (e) {
    Alert.alert('No se han podido guardar los cambios', e instanceof Error ? e.message : '');
    return null;
  }
}

/**
 * Hoja «¿Quién hizo …?» (0.37, HU6.11): cambia las personas de un registro, aparte de a
 * quién le tocaba. Desde la 0.37.1 se marca y luego se pulsa «Guardar cambios».
 */
export function useWhoDid(people: Person[], meId: string | null) {
  const [target, setTarget] = useState<Target | null>(null);
  const saved: DoneDraft = { memberIds: target?.current ?? [] };
  const sheet = (
    <BottomSheet visible={target !== null} onClose={() => setTarget(null)} style={styles.sheet}>
      <Text style={styles.kicker} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        {target ? `«${target.title}» · hecha` : ''}
      </Text>
      {target && (
        <DoneEditor
          key={target.completionId}
          people={people}
          meId={meId}
          saved={saved}
          onCancel={() => setTarget(null)}
          onSave={(draft) => {
            const id = saveDone(target.completionId, draft);
            if (!id) return;
            setTarget(null);
            target.onDone?.(id, draft.memberIds);
          }}
        />
      )}
    </BottomSheet>
  );
  return { open: setTarget, sheet };
}

const styles = StyleSheet.create({
  sheet: { gap: spacing.sm },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.primary,
  },
});
