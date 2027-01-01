import { Platform } from 'react-native';

/** Versión web (0.112, tablero 53, PL3 A): sin avisos locales, widgets ni calendario del móvil. */
export const IS_WEB = Platform.OS === 'web';
