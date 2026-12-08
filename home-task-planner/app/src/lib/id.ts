import { randomUUID } from 'expo-crypto';

/** Identificador UUID v4 generado en el móvil. */
export function newId(): string {
  return randomUUID();
}
