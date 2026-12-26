import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { track } from '@/lib/usage';
import * as Sharing from 'expo-sharing';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';

import { achievementsData } from '@/db/achievementsData';
import { db } from '@/db/client';
import { useHistory, useHousehold, useMembers } from '@/db/hooks';
import { unlockedIds } from '@/domain/achievements';
import { MONTH_NAMES } from '@/domain/calendar';
import { parseISODate } from '@/domain/dates';
import { formatDuration } from '@/domain/monthly';
import { yearCards, yearReview, type YearCard } from '@/domain/yearReview';
import { useToday } from '@/lib/useToday';
import { useReduceMotion } from '@/ui/motion';
import { fonts, heading, spacing } from '@/ui/theme';

/**
 * «Tu año en casa» (0.68, aprobado en el lienzo, tablero 19): el año del hogar en tarjetas que
 * se pasan tocando (mitad derecha, siguiente; izquierda, anterior) y la última se comparte como
 * imagen. Los colores de cada tarjeta son propios y cumplen 4,5:1 en modo claro y oscuro.
 */
export default function TuAno() {
  const today = useToday();
  const params = useLocalSearchParams<{ year?: string }>();
  const year = Number(params.year) || Number(today.slice(0, 4));
  const all = useHistory(`${year}-01-01`, `${year}-12-31`);
  const people = useMembers();
  const { household } = useHousehold();
  const reduce = useReduceMotion();
  const [i, setI] = useState(0);
  const shot = useRef<ComponentRef<typeof View>>(null);

  const cards = useMemo(() => {
    const review = yearReview(
      all,
      year,
      people.map((p) => p.id),
      today,
    );
    const achievements = unlockedIds(achievementsData(db, today).list).length;
    return yearCards(review, {
      household: household?.name ?? 'Vuestra casa',
      names: new Map(people.map((p) => [p.id, p.name])),
      achievements,
      dayLabel: (d) => {
        const date = parseISODate(d);
        return `${date.getDate()} de ${MONTH_NAMES[date.getMonth()]}`;
      },
      duration: formatDuration,
    });
  }, [all, year, people, household, today]);

  const card: YearCard = cards[Math.min(i, cards.length - 1)];
  const last = i >= cards.length - 1;
  const next = () => (last ? share() : setI(i + 1));
  const prev = () => setI(Math.max(0, i - 1));

  async function share() {
    if (!shot.current) return;
    const uri = await captureRef(shot, { format: 'png', quality: 1 });
    track('anual.compartido');
    await Sharing.shareAsync(uri, {
      mimeType: 'image/png',
      dialogTitle: 'Compartir tu año en casa',
    });
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: card.bg }]} edges={['top', 'bottom']}>
      <Stack.Screen options={{ headerShown: false }} />
      <View
        style={styles.bars}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {cards.map((c, k) => (
          <View
            key={c.key}
            style={[styles.bar, { backgroundColor: card.fg, opacity: k <= i ? 1 : 0.3 }]}
          />
        ))}
      </View>
      <View style={styles.top}>
        <Text style={[styles.step, { color: card.fg }]}>
          TU {year} EN CASA · {i + 1}/{cards.length}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar"
          onPress={() => router.back()}
          hitSlop={12}
          style={styles.close}
        >
          <Text style={[styles.closeText, { color: card.fg }]}>✕</Text>
        </Pressable>
      </View>
      <View style={styles.middle}>
        {/* Toques en las mitades (como en las historias); con TalkBack, los botones de abajo. */}
        <Pressable style={styles.half} onPress={prev} accessible={false} />
        <Pressable style={styles.half} onPress={next} accessible={false} />
        <View
          ref={shot}
          collapsable={false}
          pointerEvents="none"
          style={[styles.card, { backgroundColor: card.bg }]}
          accessible
          accessibilityLiveRegion={reduce ? 'none' : 'polite'}
          accessibilityLabel={`${card.kicker}. ${card.big}. ${card.text}`}
        >
          <Text style={styles.emoji}>{card.emoji}</Text>
          <Text style={[styles.kicker, { color: card.fg }]}>{card.kicker}</Text>
          <Text style={[styles.big, { color: card.fg }]} adjustsFontSizeToFit numberOfLines={2}>
            {card.big}
          </Text>
          <Text style={[styles.text, { color: card.fg }]}>{card.text}</Text>
          {card.shares && (
            <View style={{ gap: 6 }}>
              <View style={styles.shareBar}>
                {card.shares.map((s) => (
                  <View
                    key={s.name}
                    style={{ flex: Math.max(s.share, 0.01), backgroundColor: s.color }}
                  />
                ))}
              </View>
              <View style={styles.shareLegend}>
                {card.shares.map((s) => (
                  <Text key={s.name} style={[styles.legend, { color: card.fg }]}>
                    {s.name} {Math.round(s.share * 100)} %
                  </Text>
                ))}
              </View>
            </View>
          )}
          <Text style={[styles.brand, { color: card.fg }]}>Hogarín · {card.footer}</Text>
        </View>
      </View>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Anterior"
          accessibilityState={{ disabled: i === 0 }}
          onPress={prev}
          style={[styles.round, { borderColor: card.fg }]}
        >
          <Text style={[styles.roundText, { color: card.fg }]}>‹</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={next}
          style={[styles.main, { backgroundColor: card.fg }]}
        >
          <Text style={[styles.mainText, { color: card.bg }]}>
            {last ? 'Compartir la imagen' : 'Siguiente'}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, paddingHorizontal: spacing.xl, paddingBottom: spacing.lg, gap: spacing.md },
  bars: { flexDirection: 'row', gap: 4, paddingTop: spacing.md },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  step: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8 },
  close: { width: 48, height: 48, alignItems: 'flex-end', justifyContent: 'center' },
  closeText: { fontSize: 22, fontWeight: '700' },
  middle: { flex: 1, flexDirection: 'row' },
  half: { flex: 1, zIndex: 1 },
  card: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    gap: spacing.md,
    paddingVertical: spacing.lg,
  },
  emoji: { fontSize: 60 },
  kicker: { fontSize: heading(18), fontFamily: fonts.heading },
  big: { fontSize: heading(48), lineHeight: heading(52), fontFamily: fonts.heading },
  text: { fontSize: 17, lineHeight: 24 },
  shareBar: { flexDirection: 'row', height: 18, borderRadius: 9, overflow: 'hidden', gap: 2 },
  shareLegend: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' },
  legend: { fontSize: 14, fontWeight: '700' },
  brand: { fontSize: 12, fontWeight: '700', opacity: 0.85, marginTop: spacing.md },
  actions: { flexDirection: 'row', gap: spacing.sm },
  round: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundText: { fontSize: 24, fontWeight: '700' },
  main: { flex: 1, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  mainText: { fontSize: 16, fontWeight: '800' },
});
