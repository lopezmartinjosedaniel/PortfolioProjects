import { useEffect, useRef, useState } from 'react';
import { Animated, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { syncNow, useSyncStatus } from '@/sync/manager';

import { ChimneyLoader } from './ChimneyLoader';
import { spring } from './motion';
import { colors, radius } from './theme';

/** Lo mínimo que se ve Hogarín buscando, para que no sea un parpadeo. */
export const PEEK_MIN_MS = 900;
/** Lo que se queda diciendo «Al día» antes de subir. */
export const PEEK_DONE_MS = 1100;

type Phase = 'idle' | 'busy' | 'done';

/**
 * Deslizar para actualizar (0.76, lienzo 14.2) en Hoy, Calendario y Casa: al tirar de la lista
 * hacia abajo se sincroniza y Hogarín asoma por arriba echando humo; al acabar dice «Al día» y
 * vuelve a subir. Solo si el hogar se sincroniza (si no, no hay nada que traer). El círculo del
 * sistema queda oculto: el que avisa es Hogarín.
 */
export function usePullRefresh() {
  const { configured, error } = useSyncStatus();
  const [phase, setPhase] = useState<Phase>('idle');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const onRefresh = () => {
    if (phase !== 'idle') return;
    setPhase('busy');
    const started = Date.now();
    syncNow()
      .catch(() => undefined)
      .finally(() => {
        const wait = Math.max(0, PEEK_MIN_MS - (Date.now() - started));
        timers.current.push(
          setTimeout(() => {
            setPhase('done');
            timers.current.push(setTimeout(() => setPhase('idle'), PEEK_DONE_MS));
          }, wait),
        );
      });
  };
  const refreshControl = configured ? (
    <RefreshControl
      refreshing={phase === 'busy'}
      onRefresh={onRefresh}
      progressViewOffset={-200}
      colors={['transparent']}
      progressBackgroundColor="transparent"
      accessibilityLabel="Actualizar"
    />
  ) : undefined;
  const peek = phase === 'idle' ? null : <RefreshPeek done={phase === 'done'} failed={!!error} />;
  return { refreshControl, peek };
}

function RefreshPeek({ done, failed }: { done: boolean; failed: boolean }) {
  const [y] = useState(() => new Animated.Value(-140));
  useEffect(() => {
    spring(y, { toValue: 0, useNativeDriver: true, speed: 14, bounciness: 10 }).start();
  }, [y]);
  const text = !done ? 'Buscando cambios' : failed ? 'Sin conexión ahora' : 'Al día';
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[styles.wrap, { transform: [{ translateY: y }] }]}
    >
      <ChimneyLoader size={48} label={text} done={done && !failed} />
      <View style={styles.pill}>
        <Text style={styles.text}>{done ? text : `${text}…`}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 4,
    left: 0,
    right: 0,
    alignItems: 'center',
    gap: 4,
    zIndex: 20,
  },
  pill: {
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.primaryDark,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  text: { fontSize: 12, fontWeight: '700', color: colors.primaryDark },
});
