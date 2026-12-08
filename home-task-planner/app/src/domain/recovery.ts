/** Alfabeto sin letras ni números que se confunden (0/O, 1/I/L, U/V). 30 símbolos. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTWXYZ23456789';
export const CODE_LENGTH = 20;

/**
 * Código de recuperación (espec. HU1.1): 20 símbolos (~97 bits) en grupos de 4.
 * `random` debe dar bytes aleatorios criptográficos.
 */
export function generateRecoveryCode(random: (n: number) => Uint8Array): string {
  const out: string[] = [];
  // Rechazo para que cada símbolo sea equiprobable.
  const limit = 256 - (256 % ALPHABET.length);
  while (out.length < CODE_LENGTH) {
    for (const b of random(CODE_LENGTH * 2)) {
      if (b < limit && out.length < CODE_LENGTH) out.push(ALPHABET[b % ALPHABET.length]);
    }
  }
  return formatRecoveryCode(out.join(''));
}

/** Quita espacios y guiones y pasa a mayúsculas. */
export function normalizeRecoveryCode(text: string): string {
  return text.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function formatRecoveryCode(text: string): string {
  return (
    normalizeRecoveryCode(text)
      .match(/.{1,4}/g)
      ?.join('-') ?? ''
  );
}

export function isValidRecoveryCode(text: string): boolean {
  const c = normalizeRecoveryCode(text);
  return c.length === CODE_LENGTH && [...c].every((ch) => ALPHABET.includes(ch));
}
