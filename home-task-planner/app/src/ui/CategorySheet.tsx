import { Text, View } from 'react-native';

import { CATEGORIES, guessCategory, type TaskCategory } from '@/domain/categories';

import { BottomSheet } from './BottomSheet';
import { Chip } from './components';
import { colors, spacing } from './theme';

/**
 * Elegir el tipo de una tarea (0.84, lienzo de UX 23, RA5). «Según el nombre» lo deja en
 * automático (lo que sale del título).
 */
export function CategorySheet({
  visible,
  title,
  chosen,
  onPick,
  onClose,
}: {
  visible: boolean;
  title: string;
  /** El tipo elegido a mano; null = según el nombre. */
  chosen: TaskCategory | null;
  onPick: (value: TaskCategory | null) => void;
  onClose: () => void;
}) {
  const guess = guessCategory(title);
  const guessLabel = guess ? CATEGORIES.find((c) => c.id === guess)?.label : null;
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={{ gap: spacing.md }}>
        <Text style={{ fontSize: 18, fontWeight: '800', color: colors.ink }}>Tipo de tarea</Text>
        <Text style={{ fontSize: 13, lineHeight: 19, color: colors.textSecondary }}>
          Sirve para filtrar en Hoy y en Buscar, y el reparto junta las del mismo tipo.
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          <Chip
            label={guessLabel ? `Según el nombre (${guessLabel})` : 'Según el nombre'}
            selected={chosen === null}
            onPress={() => onPick(null)}
          />
          {CATEGORIES.map((c) => (
            <Chip
              key={c.id}
              label={`${c.emoji} ${c.label}`}
              selected={chosen === c.id}
              onPress={() => onPick(c.id)}
            />
          ))}
        </View>
      </View>
    </BottomSheet>
  );
}
