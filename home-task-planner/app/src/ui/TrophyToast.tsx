import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useContext, useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { spring, timing } from './motion';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { celebrate } from './celebrations';
import { shiftTrophy, TIER_COLOR, TIER_LABEL, useCurrentTrophy } from './trophies';
import { fitLines } from './theme';

const SHOW_MS = 4500;

/**
 * Aviso emergente al conseguir un logro o un reto: baja desde arriba, se queda unos segundos
 * y se va. Tocarlo abre los logros. Si hay varios, salen de uno en uno. Desde la 0.75 (lienzo
 * 13.2) baja con un rebote, lleva el contorno del color del trofeo y un brillo lo recorre; desde
 * la 0.76 (lienzo 14.3), la medalla da una vuelta.
 */
export function TrophyToast() {
  const trophy = useCurrentTrophy();
  const top = useContext(SafeAreaInsetsContext)?.top ?? 0;
  const [y] = useState(() => new Animated.Value(-160));
  const [shine] = useState(() => new Animated.Value(0));
  const [flip] = useState(() => new Animated.Value(0));
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (!trophy) return;
    // 0.107 (CF1 A): el logro cae en platino con estrellas; semana o mes al día, con casitas; los
    // demás retos, en su metal.
    const house = /^(semana|mes):aldia/.test(trophy.key);
    celebrate(trophy.tier === 'platino' ? 'medal' : house ? 'house' : 'trophy', null, trophy.tier);
    y.setValue(-160);
    shine.setValue(0);
    flip.setValue(0);
    const show = Animated.parallel([
      spring(y, { toValue: 0, useNativeDriver: true, bounciness: 10 }),
      timing(flip, {
        toValue: 1,
        duration: 700,
        delay: 200,
        easing: Easing.out(Easing.back(1.4)),
        useNativeDriver: true,
      }),
      timing(shine, {
        toValue: 1,
        duration: 900,
        delay: 450,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
    ]);
    show.start();
    const hide = setTimeout(() => {
      timing(y, { toValue: -160, duration: 250, useNativeDriver: true }).start(() => shiftTrophy());
    }, SHOW_MS);
    return () => clearTimeout(hide);
  }, [trophy, y, shine, flip]);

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
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={[styles.toast, { borderColor: color }]}
      >
        {width > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.shine,
              {
                transform: [
                  {
                    translateX: shine.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-SHINE, width + SHINE],
                    }),
                  },
                ],
              },
            ]}
          >
            <Svg width={SHINE} height="100%">
              <Defs>
                <LinearGradient id="brillo" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
                  <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.35" />
                  <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
                </LinearGradient>
              </Defs>
              <Rect width={SHINE} height="100%" fill="url(#brillo)" />
            </Svg>
          </Animated.View>
        )}
        <Animated.View
          style={[
            styles.medal,
            {
              borderColor: color,
              transform: [
                { perspective: 400 },
                {
                  rotateY: flip.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', '360deg'],
                  }),
                },
                {
                  scale: flip.interpolate({
                    inputRange: [0, 0.5, 1],
                    outputRange: [1, 1.18, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <Ionicons name="trophy" size={24} color={color} />
        </Animated.View>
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

const SHINE = 70;

const styles = StyleSheet.create({
  shine: { position: 'absolute', top: 0, bottom: 0, left: 0, width: SHINE },
  wrap: { position: 'absolute', left: 12, right: 12, zIndex: 1000, elevation: 12 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#1E2228',
    borderRadius: 14,
    borderWidth: 2,
    overflow: 'hidden',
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
