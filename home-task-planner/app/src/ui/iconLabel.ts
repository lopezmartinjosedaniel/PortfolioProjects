import { Platform, ToastAndroid } from 'react-native';

/**
 * Nombre de un botón de solo icono al mantenerlo pulsado (0.103, lienzo de UX 42, UA4 A), como
 * la etiqueta que Android enseña en sus barras. TalkBack ya lee la etiqueta accesible.
 */
export function showIconLabel(label: string) {
  if (Platform.OS === 'android') ToastAndroid.show(label, ToastAndroid.SHORT);
}
