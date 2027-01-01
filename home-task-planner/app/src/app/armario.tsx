import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { ACHIEVEMENTS_DEMO_KEY, achievementsData } from '@/db/achievementsData';
import { db } from '@/db/client';
import { useLocalSetting, useTaskViews } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import { ACCESSORIES, ACCESSORY_KEY, parseAccessory, type Accessory } from '@/domain/accessories';
import { describeId, unlockedIds } from '@/domain/achievements';
import { mascotSvg } from '@/domain/mascot';
import { useToday } from '@/lib/useToday';
import { useCostume, useMascotColor } from '@/ui/costume';
import { colors, fonts, radius, spacing } from '@/ui/theme';

/**
 * El armario de Hogarín (0.107, lienzo de UX 52.1, GM2 A): accesorios que se desbloquean con
 * logros del hogar; nunca se compran. Cada móvil elige uno y se ve en la app y en los widgets.
 */
export default function ArmarioScreen() {
  const today = useToday();
  const { views } = useTaskViews(today);
  const demo = useLocalSetting(ACHIEVEMENTS_DEMO_KEY);
  const chosen = parseAccessory(useLocalSetting(ACCESSORY_KEY));
  const color = useMascotColor();
  const costume = useCostume();
  const unlocked = useMemo(
    () => unlockedIds(achievementsData(db, today).list),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today, views, demo],
  );
  const pick = (id: Accessory | null) => setLocal(db, ACCESSORY_KEY, id);
  const worn =
    chosen && unlocked.includes(ACCESSORIES.find((a) => a.id === chosen)!.unlock) ? chosen : null;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View
        style={styles.preview}
        accessible
        accessibilityLabel={worn ? `Hogarín con ${label(worn)}` : 'Hogarín sin accesorio'}
      >
        <SvgXml
          xml={mascotSvg('happy', false, false, null, { color, accessory: worn })}
          width={140}
          height={140}
        />
      </View>
      <Text style={styles.help}>
        Se desbloquean con los logros del hogar y solo se ven en este móvil.
        {costume ? ' Hoy Hogarín va de fiesta: el accesorio vuelve cuando acabe.' : ''}
      </Text>
      <View style={styles.grid}>
        <Cell
          title="Nada"
          hint="Como siempre"
          selected={worn === null}
          onPress={() => pick(null)}
          xml={mascotSvg('happy', false, false, null, { color })}
        />
        {ACCESSORIES.map((a) => {
          const open = unlocked.includes(a.unlock);
          return (
            <Cell
              key={a.id}
              title={a.label}
              hint={open ? 'Desbloqueado' : describeId(a.unlock)}
              locked={!open}
              selected={worn === a.id}
              onPress={open ? () => pick(a.id) : undefined}
              xml={mascotSvg('happy', false, false, null, { color, accessory: a.id })}
            />
          );
        })}
      </View>
    </ScrollView>
  );
}

const label = (id: Accessory) => ACCESSORIES.find((a) => a.id === id)!.label.toLowerCase();

function Cell({
  title,
  hint,
  xml,
  selected,
  locked,
  onPress,
}: {
  title: string;
  hint: string;
  xml: string;
  selected: boolean;
  locked?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled: locked }}
      accessibilityLabel={`${title}. ${locked ? `Se desbloquea con: ${hint}` : hint}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.cell,
        selected && { borderColor: colors.primary },
        pressed && onPress && { opacity: 0.85 },
      ]}
    >
      <View style={locked && { opacity: 0.35 }}>
        <SvgXml xml={xml} width={72} height={72} />
      </View>
      {locked && (
        <View style={styles.lock}>
          <Ionicons name="lock-closed" size={16} color={colors.textSecondary} />
        </View>
      )}
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.hint} numberOfLines={2}>
        {hint}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: 60, gap: spacing.md },
  preview: { alignItems: 'center', paddingVertical: spacing.sm },
  help: { fontSize: 13, lineHeight: 19, color: colors.textSecondary, textAlign: 'center' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  cell: {
    width: '48%',
    alignItems: 'center',
    gap: 2,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  lock: { position: 'absolute', top: spacing.sm, right: spacing.sm },
  title: { fontSize: 15, fontFamily: fonts.heading, color: colors.ink },
  hint: { fontSize: 12, color: colors.textSecondary, textAlign: 'center' },
});
