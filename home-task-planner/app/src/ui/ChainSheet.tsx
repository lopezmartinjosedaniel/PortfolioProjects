import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useGroupLink, useMe, useMembers } from '@/db/hooks';
import { askGroupText, waitsFor } from '@/domain/chainWarning';

import { BottomSheet } from './BottomSheet';
import { Button } from './components';
import { GroupShareSheet } from './GroupChat';
import { colors, spacing } from './theme';

type ChainItem = {
  id: string;
  title: string;
  afterTaskId: string | null;
  waiting: boolean;
  doneTodayId: string | null;
  status: string;
  assignedMemberId?: string | null;
};

type Ask<T> = { task: T; previous: T; only: () => void; both: (previous: T) => void };

/**
 * Al marcar una tarea que espera a otra que aún no se ha hecho (0.80, lienzo de UX 19, EN1):
 * pregunta antes con «Marcar las dos», «Marcar solo esta», «Pedírselo al grupo…» (EN3, si la
 * anterior es de otra persona en un hogar compartido) y «Cancelar».
 */
export function useChainGuard<T extends ChainItem>(views: T[]) {
  const [ask, setAsk] = useState<Ask<T> | null>(null);
  const [groupText, setGroupText] = useState<string | null>(null);
  const people = useMembers();
  const me = useMe();
  const link = useGroupLink();

  /** Marca `task` con `only`, o pregunta antes si espera a otra; `both` marca también la anterior. */
  const guard = (task: T, only: () => void, both: (previous: T) => void) => {
    const previous = waitsFor(task, views);
    if (!previous) return only();
    setAsk({ task, previous, only, both });
  };

  const owner =
    ask &&
    people.length > 1 &&
    ask.previous.assignedMemberId &&
    ask.previous.assignedMemberId !== me?.id
      ? (people.find((p) => p.id === ask.previous.assignedMemberId)?.name ?? null)
      : null;
  const close = () => setAsk(null);

  const element = (
    <>
      <BottomSheet visible={!!ask} onClose={close}>
        {ask && (
          <View style={{ gap: spacing.md }} accessibilityRole="alert">
            <Text style={styles.title} accessibilityRole="header">
              Falta «{ask.previous.title}»
            </Text>
            <Text style={styles.body}>
              «{ask.task.title}» va después de «{ask.previous.title}», que aún no se ha hecho
              {owner ? ` (le toca a ${owner})` : ''}.
            </Text>
            <Button
              label="Marcar las dos como hechas"
              onPress={() => {
                const a = ask;
                close();
                a.both(a.previous);
              }}
            />
            <Button
              label={`Marcar solo «${ask.task.title}»`}
              variant="secondary"
              onPress={() => {
                const a = ask;
                close();
                a.only();
              }}
            />
            {owner && (
              <Button
                label="Pedírselo al grupo…"
                variant="secondary"
                onPress={() => {
                  const a = ask;
                  close();
                  setGroupText(askGroupText(a.previous.title, a.task.title));
                }}
              />
            )}
            <Pressable accessibilityRole="button" onPress={close} style={styles.cancel} hitSlop={4}>
              <Text style={styles.body}>Cancelar</Text>
            </Pressable>
          </View>
        )}
      </BottomSheet>
      <GroupShareSheet
        title={groupText !== null ? '' : null}
        text={groupText ?? undefined}
        link={link}
        onClose={() => setGroupText(null)}
      />
    </>
  );
  return { guard, element };
}

const styles = StyleSheet.create({
  title: { fontSize: 19, fontWeight: '800', color: colors.ink },
  body: { fontSize: 14, lineHeight: 20, color: colors.ink },
  cancel: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
