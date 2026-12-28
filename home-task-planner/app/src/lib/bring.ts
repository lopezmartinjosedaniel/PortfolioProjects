import { openApplication } from 'expo-intent-launcher';
import { Linking } from 'react-native';

/** Bring! (lista de la compra) en Android. */
export const BRING_PACKAGE = 'ch.publisheria.bring';

export { BRING_SHORTCUT_KEY, isShoppingTask } from '@/domain/shopping';

/**
 * Abre Bring!; si no está instalada, su ficha en Google Play (o la web si tampoco hay
 * Play Store). Devuelve qué se abrió.
 */
export async function openBring(): Promise<'app' | 'store' | 'web'> {
  try {
    openApplication(BRING_PACKAGE);
    return 'app';
  } catch {
    try {
      await Linking.openURL(`market://details?id=${BRING_PACKAGE}`);
      return 'store';
    } catch {
      await Linking.openURL(`https://play.google.com/store/apps/details?id=${BRING_PACKAGE}`);
      return 'web';
    }
  }
}
