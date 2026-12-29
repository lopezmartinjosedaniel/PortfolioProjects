import { useSegments } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { screenName } from '@/domain/usage';

import { recordScreen } from './screenTrail';
import { flushUsage, trackScreen } from './usage';

/** Análisis de uso (0.70): apunta cada pantalla y envía lo pendiente al salir de la app. */
export function UsageBridge() {
  const segments = useSegments();
  const name = screenName(segments as string[]);
  useEffect(() => {
    trackScreen(name);
    recordScreen(name);
  }, [name]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') void flushUsage();
    });
    return () => sub.remove();
  }, []);
  return null;
}
