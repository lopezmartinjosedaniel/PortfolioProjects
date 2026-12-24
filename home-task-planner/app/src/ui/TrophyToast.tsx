import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useContext, useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { spring, timing } from './motion';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { celebrate } from './celebrations';
import { shiftTrophy, TIER_COLOR, TIER_LABEL, useCurrentTrophy } from './trophies';
import { fitLines } from './theme';

const SHOW_MS = 4500;

/**
 * Aviso emergente al conseguir un logro o un reto: baja desde arriba, se queda unos segundos
 * y se va. Tocarlo abre los logros. Si hay varios, salen de uno en uno.
 */
export function TrophyToast() {
  const trophy = useCurrentTrophy();
  const top = useContext(SafeAreaInsetsContext)?.top ?? 0;
  const [y] = useState(() => new Animated.Value(-160));

  useEffect(() => {
    if (!trophy) return;
    celebrate('trophy');
    y.setValue(-160);
    const show = spring(y, { toValue: 0, useNativeDriver: true, bounciness: 6 });
    show.start();
    const hide = setTimeout(() => {
      timing(y, { toValue: -160, duration: 250, useNativeDriver: true }).start(() => shiftTrophy());
    }, SHOW_MS);
    return () => clearTimeout(hide);
  }, [trophy, y]);

  if (!trophy) return null;
  const color = TIER_COLOR[trophy.tier];
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.wrap, { top: top + 8, transform: [{ translateY: y }] }]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLiveRegion="polite"
        accessibilityLabel={`Trofeo de ${TIER_LABEL[trophy.tier]}: ${trophy.title}. ${trophy.description}`}
        onPress={() => {
          shiftTrophy();
          router.push('/logros');
        }}
        style={styles.toast}
      >
        <View style={[styles.medal, { borderColor: color }]}>
          <Ionicons name="trophy" size={24} color={color} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.kicker}>Has conseguido un trofeo de {TIER_LABEL[trophy.tier]}</Text>
          <Text style={styles.title} numberOfLines={fitLines(1)}>
            {trophy.title}
          </Text>
          <Text style={styles.body} numberOfLines={2}>
            {trophy.description}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, zIndex: 1000, elevation: 12 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#1E2228',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 12,
  },
  medal: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    backgroundColor: '#2A2F36',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kicker: { fontSize: 12, color: '#B7C0C8' },
  title: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  body: { fontSize: 13, color: '#D5DBE0' },
});
