import { getRandomBytes } from 'expo-crypto';

import { generateRecoveryCode } from '@/domain/recovery';

/**
 * Secretos en la versión web (0.112): el navegador no tiene un almacén cifrado como Android, así
 * que van en el almacenamiento local de la web, que solo lee este origen. Riesgo aceptado en
 * docs/seguridad.md (decimonovena fase). Misma interfaz que secrets.ts.
 */
const CODE = 'hogarin.recovery-code';
const REGISTERED = 'hogarin.recovery-registered';

const get = (k: string) => Promise.resolve(globalThis.localStorage?.getItem(k) ?? null);
const set = (k: string, v: string) => globalThis.localStorage?.setItem(k, v);
const del = (k: string) => globalThis.localStorage?.removeItem(k);

export async function getRecoveryCode(): Promise<string | null> {
  return get(CODE);
}

export async function ensureRecoveryCode(): Promise<string> {
  const existing = await getRecoveryCode();
  if (existing) return existing;
  return newRecoveryCode();
}

export async function newRecoveryCode(): Promise<string> {
  const code = generateRecoveryCode(getRandomBytes);
  set(CODE, code);
  del(REGISTERED);
  return code;
}

export async function setRecoveryCode(code: string, registeredFor: string | null) {
  set(CODE, code);
  if (registeredFor) set(REGISTERED, registeredFor);
  else del(REGISTERED);
}

export async function recoveryRegisteredFor(): Promise<string | null> {
  return get(REGISTERED);
}

export async function markRecoveryRegistered(memberId: string) {
  set(REGISTERED, memberId);
}

export async function clearSecrets() {
  del(CODE);
  del(REGISTERED);
}
