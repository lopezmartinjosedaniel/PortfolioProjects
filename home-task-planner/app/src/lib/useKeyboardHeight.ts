import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/**
 * Lo que el teclado tapa por encima de la barra de navegación (0.104.2). En Android, la app se
 * dibuja de borde a borde y la ventana no se encoge con el teclado, así que `KeyboardAvoidingView`
 * no basta: quien lo usa suma esta altura a su margen inferior (más la zona segura).
 */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hide = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const a = Keyboard.addListener(show, (e) => setHeight(Math.max(0, e.endCoordinates.height)));
    const b = Keyboard.addListener(hide, () => setHeight(0));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);
  return height;
}
