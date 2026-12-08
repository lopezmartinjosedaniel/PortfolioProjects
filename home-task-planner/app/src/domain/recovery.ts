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

/** Código de recuperación y la persona para la que está registrado. */
export type CodeCopy = { code: string; member: string };

/** Lee la copia guardada en la base de datos; null si no hay o está rota. */
export function parseCodeCopy(raw: string | null): CodeCopy | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<CodeCopy>;
    return typeof v.code === 'string' && typeof v.member === 'string'
      ? { code: v.code, member: v.member }
      : null;
  } catch {
    return null;
  }
}

/**
 * Código con el que reconectar a esta persona tras reinstalar: el del almacén seguro si sigue
 * ahí, si no la copia de la base de datos (que vuelve con la copia de seguridad de Android).
 * Solo vale un código registrado para esa misma persona: nunca se recupera a otra.
 */
export function reconnectCode(
  meId: string,
  secure: CodeCopy | null,
  copyRaw: string | null,
): string | null {
  if (secure?.member === meId) return secure.code;
  const copy = parseCodeCopy(copyRaw);
  return copy?.member === meId ? copy.code : null;
}
