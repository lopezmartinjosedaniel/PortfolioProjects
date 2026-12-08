import { openApplication } from 'expo-intent-launcher';
import { Linking } from 'react-native';

/** Bring! (lista de la compra) en Android. */
export const BRING_PACKAGE = 'ch.publisheria.bring';

/** Si el título de una tarea es de hacer la compra («Hacer la compra», «Comprar pilas»). */
export function isShoppingTask(title: string): boolean {
  return /\bcompra(r|s)?\b|supermercado|\bsúper\b/i.test(title);
}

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

/** Ajuste de este móvil: 'off' para no mostrar el acceso a Bring! en Hoy. */
export const BRING_SHORTCUT_KEY = 'bring.shortcut';
