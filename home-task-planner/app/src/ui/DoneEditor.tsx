import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  canSaveDone,
  doneByLabel,
  doneChanges,
  stepMinutes,
  toggleWho,
  type DoneDraft,
  type Person,
} from '@/domain/whoDid';

import { Button, Chip, IconButton } from './components';
import { colors, spacing } from './theme';

/**
 * Editor de lo apuntado de una tarea ya hecha (0.37.1): quién la hizo y, si se pasan, los
 * minutos. Lo que se toca queda en borrador; «Guardar cambios» solo se activa si algo cambia.
 * El que lo usa le pone `key` con el registro para empezar de cero tras guardar.
 */
export function DoneEditor({
  people,
  meId,
  saved,
  onSave,
  onCancel,
  notice,
}: {
  people: Person[];
  meId: string | null;
  saved: DoneDraft;
  onSave: (draft: DoneDraft) => void;
  onCancel?: () => void;
  /** Aviso cuando no hay nada pendiente, p. ej. «Cambios guardados». */
  notice?: string | null;
}) {
  const [draft, setDraft] = useState<DoneDraft>(saved);
  const changes = doneChanges(saved, draft);
  const dirty = changes.length > 0;
  const canSave = canSaveDone(saved, draft);

  return (
    <View style={styles.box}>
      {people.length > 1 && (
        <>
          <Text style={styles.label}>¿Quién la hizo?</Text>
          <View style={styles.chips}>
            {people.map((p) => (
              <Chip
                key={p.id}
                label={p.id === meId ? `${p.name} (tú)` : p.name}
                selected={draft.memberIds.includes(p.id)}
                onPress={() => setDraft({ ...draft, memberIds: toggleWho(draft.memberIds, p.id) })}
              />
            ))}
          </View>
          <Text style={styles.hint}>
            {draft.memberIds.length === 0
              ? 'Marca al menos a una persona.'
              : draft.memberIds.length > 1
                ? 'En común: cuenta entera para cada persona.'
                : 'Marca a varias si la hicisteis en común.'}
          </Text>
        </>
      )}

      {draft.minutes !== undefined && (
        <>
          <Text style={styles.label}>Tiempo</Text>
          <View style={styles.minutes}>
            <IconButton
              icon="remove"
              label="Cinco minutos menos"
              onPress={() => setDraft({ ...draft, minutes: stepMinutes(draft.minutes!, -1) })}
            />
            <Text style={styles.minutesValue} accessibilityLiveRegion="polite">
              {draft.minutes} min
            </Text>
            <IconButton
              icon="add"
              label="Cinco minutos más"
              onPress={() => setDraft({ ...draft, minutes: stepMinutes(draft.minutes!, 1) })}
            />
          </View>
        </>
      )}

      {dirty && (
        <Text style={styles.pending} accessibilityLiveRegion="polite">
          Sin guardar:{' '}
          {changes
            .map((c) =>
              c === 'who'
                ? `la hizo ${doneByLabel(draft.memberIds, people, meId)}`
                : `${draft.minutes} min`,
            )
            .join(' · ')}
        </Text>
      )}
      {!dirty && notice && (
        <Text style={styles.notice} accessibilityLiveRegion="polite">
          {notice}
        </Text>
      )}
      <View style={styles.actions}>
        {(dirty || onCancel) && (
          <Button
            label={dirty ? 'Descartar' : 'Cerrar'}
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => (dirty ? setDraft(saved) : onCancel?.())}
          />
        )}
        <Button
          label="Guardar cambios"
          style={{ flex: 1 }}
          disabled={!canSave}
          onPress={() => onSave(draft)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  label: { fontSize: 14, fontWeight: '700', color: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  hint: { fontSize: 13, color: colors.textSecondary },
  minutes: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  minutesValue: { fontSize: 18, fontWeight: '700', color: colors.ink, minWidth: 72 },
  pending: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.warningText,
    backgroundColor: colors.warningSoft,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  notice: { fontSize: 13, fontWeight: '600', color: colors.primaryDark },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
});
