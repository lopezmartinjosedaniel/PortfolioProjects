import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { formatRelativeDay, type ISODate } from '@/domain/dates';

import { BottomSheet } from './BottomSheet';
import { Button } from './components';
import { colors, fonts, heading, radius, spacing } from './theme';

export type CatchUpItem = { id: string; title: string; roomName: string; next: ISODate | null };

/**
 * «Ponerse al día» (0.89, lienzo de UX 26, QA1.4): todas marcadas; se puede desmarcar alguna.
 * El padre la reinicia con `key` al abrirla.
 */
export function CatchUpSheet({
  items,
  today,
  visible,
  onConfirm,
  onClose,
}: {
  items: CatchUpItem[];
  today: ISODate;
  visible: boolean;
  onConfirm: (ids: string[]) => void;
  onClose: () => void;
}) {
  const [off, setOff] = useState<Set<string>>(new Set());
  const chosen = items.filter((i) => !off.has(i.id));
  const toggle = (id: string) =>
    setOff((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  return (
    <BottomSheet visible={visible} onClose={onClose} style={styles.sheet}>
      <Text style={styles.title}>Ponerse al día</Text>
      <Text style={styles.help}>
        Cada una vuelve a su próxima vez desde hoy. No cuenta como hecha ni como fallo, y no cambia
        el reparto.
      </Text>
      <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: spacing.xs }}>
        {items.map((i) => {
          const on = !off.has(i.id);
          return (
            <Pressable
              key={i.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={i.title}
              onPress={() => toggle(i.id)}
              style={[styles.option, on && styles.optionOn]}
            >
              <Ionicons
                name={on ? 'checkbox' : 'square-outline'}
                size={22}
                color={on ? colors.primary : colors.inkMuted}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>{i.title}</Text>
                <Text style={styles.hint}>
                  {on
                    ? i.next
                      ? `Próxima vez: ${formatRelativeDay(i.next, today)}`
                      : i.roomName
                    : 'Se queda en vencidas, para hacerla hoy'}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
      <Text style={styles.count}>
        {chosen.length} de {items.length} elegidas
      </Text>
      <Button
        label="Empezar desde hoy"
        disabled={chosen.length === 0}
        onPress={() => onConfirm(chosen.map((i) => i.id))}
      />
      <Button label="Cancelar" variant="secondary" onPress={onClose} style={{ borderWidth: 0 }} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: spacing.md },
  title: { fontSize: heading(22), fontFamily: fonts.heading, color: colors.ink },
  help: { fontSize: 14, lineHeight: 20, color: colors.inkMuted },
  option: {
    minHeight: 52,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  label: { fontSize: 15, fontWeight: '600', color: colors.ink },
  hint: { fontSize: 13, color: colors.textSecondary },
  count: { fontSize: 13, color: colors.textSecondary },
});
