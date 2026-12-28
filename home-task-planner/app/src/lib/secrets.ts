import { getRandomBytes } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import { generateRecoveryCode } from '@/domain/recovery';

/**
 * Secretos de este móvil, guardados con expo-secure-store (cifrados por Android):
 * el código de recuperación y para qué persona está registrado en el servidor.
 */
const CODE = 'hogarin.recovery-code';
const REGISTERED = 'hogarin.recovery-registered';

export async function getRecoveryCode(): Promise<string | null> {
  return SecureStore.getItemAsync(CODE);
}

/** El código de este móvil; lo crea la primera vez. */
export async function ensureRecoveryCode(): Promise<string> {
  const existing = await getRecoveryCode();
  if (existing) return existing;
  return newRecoveryCode();
}

/** Crea un código nuevo (el anterior deja de valer al registrarlo en el servidor). */
export async function newRecoveryCode(): Promise<string> {
  const code = generateRecoveryCode(getRandomBytes);
  await SecureStore.setItemAsync(CODE, code);
  await SecureStore.deleteItemAsync(REGISTERED);
  return code;
}

export async function setRecoveryCode(code: string, registeredFor: string | null) {
  await SecureStore.setItemAsync(CODE, code);
  if (registeredFor) await SecureStore.setItemAsync(REGISTERED, registeredFor);
  else await SecureStore.deleteItemAsync(REGISTERED);
}

/** Persona para la que el código actual está registrado en el servidor. */
export async function recoveryRegisteredFor(): Promise<string | null> {
  return SecureStore.getItemAsync(REGISTERED);
}

export async function markRecoveryRegistered(memberId: string) {
  await SecureStore.setItemAsync(REGISTERED, memberId);
}

/** Borra los secretos de este móvil (al borrar mis datos). */
export async function clearSecrets() {
  await SecureStore.deleteItemAsync(CODE);
  await SecureStore.deleteItemAsync(REGISTERED);
}
