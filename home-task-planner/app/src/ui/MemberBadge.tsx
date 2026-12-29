import { StyleSheet, Text, View } from 'react-native';

import { memberColor } from '@/domain/memberColors';

import { colors } from './theme';

/**
 * Una persona, «Ambos» (conjunta) o «Hogar» (pendiente del hogar, para quien pueda). `label`
 * cambia lo que dice TalkBack (p. ej. «La hizo María» en una tarea hecha).
 */
export type Assignee = { name: string; color: string; label?: string } | 'joint' | 'household';

type Person = { id: string; name: string; color: string };

/**
 * Quién sale en el círculo de una fila (0.38.0): en las hechas hoy, quien la hizo (varias
 * personas: «Ambos»); si no, a quien le toca. Null en un hogar de una persona.
 */
export function rowBadge(
  task: {
    doneTodayId: string | null;
    doneTodayBy: string[];
    mode: string;
    openToAll: boolean;
    assignedMemberId: string | null;
  },
  people: Person[],
): Assignee | null {
  if (people.length <= 1) return null;
  if (task.doneTodayId && task.doneTodayBy.length > 0) {
    if (task.doneTodayBy.length > 1) return 'joint';
    const p = people.find((m) => m.id === task.doneTodayBy[0]);
    if (p) return { name: p.name, color: p.color, label: `La hizo ${p.name}` };
  }
  if (task.mode === 'joint') return 'joint';
  if (task.openToAll) return 'household';
  const p = people.find((m) => m.id === task.assignedMemberId);
  return p ? { name: p.name, color: p.color } : null;
}

/** Inicial de una persona en un círculo de su color, o «Ambos» en las conjuntas. */
export function MemberBadge({ who, size = 26 }: { who: Assignee; size?: number }) {
  if (who === 'household') {
    return (
      <View
        accessibilityLabel="Pendiente del hogar, para quien pueda"
        style={[styles.pill, styles.household, { height: size }]}
      >
        <Text style={styles.pillText}>Hogar</Text>
      </View>
    );
  }
  if (who === 'joint') {
    return (
      <View accessibilityLabel="En común" style={[styles.pill, { height: size }]}>
        <Text style={styles.pillText}>En común</Text>
      </View>
    );
  }
  return (
    <View
      accessibilityLabel={who.label ?? `Le toca a ${who.name}`}
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: memberColor(who.color),
        },
      ]}
    >
      <Text style={[styles.initial, { fontSize: size * 0.46 }]}>
        {who.name.trim().charAt(0).toUpperCase() || '?'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  initial: { color: colors.onAccent, fontWeight: '700' },
  household: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.inkMuted },
  pill: {
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: colors.track,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: { fontSize: 12, fontWeight: '700', color: colors.ink },
});
