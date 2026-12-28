import { gcm } from '@noble/ciphers/aes.js';
import { scrypt } from '@noble/hashes/scrypt.js';
import { normalizeRecoveryCode } from './recovery';

/**
 * Bytes ⇄ texto sin depender de TextEncoder/TextDecoder: el texto cifrado se pasa
 * antes a ASCII (los caracteres no ASCII se escriben como \uXXXX, válido en JSON).
 */
function toAscii(text: string): string {
  return text.replace(
    /[^\x00-\x7f]/g,
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );
}
function asciiBytes(text: string): Uint8Array {
  return Uint8Array.from(toAscii(text), (c) => c.charCodeAt(0));
}
function bytesText(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    out += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return out;
}
const base64 = {
  encode: (bytes: Uint8Array) => btoa(bytesText(bytes)),
  decode: (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)),
};

/**
 * Cifrado de la copia de seguridad (espec. HU1.4): AES-256-GCM con una clave
 * derivada del código de recuperación con scrypt. Sin el código no se puede leer.
 * El contenido es JSON: al descifrarlo, los \uXXXX vuelven a ser los caracteres originales.
 */
export type EncryptedBackup = {
  app: 'hogarin';
  v: 1;
  kdf: { name: 'scrypt'; N: number; r: number; p: number; salt: string };
  nonce: string;
  data: string;
};

const KDF = { N: 2 ** 14, r: 8, p: 1 };

function key(code: string, salt: Uint8Array, kdf = KDF): Uint8Array {
  return scrypt(normalizeRecoveryCode(code), salt, { ...kdf, dkLen: 32 });
}

export function encryptBackup(
  plaintext: string,
  code: string,
  random: (n: number) => Uint8Array,
): EncryptedBackup {
  const salt = random(16);
  const nonce = random(12);
  const data = gcm(key(code, salt), nonce).encrypt(asciiBytes(plaintext));
  return {
    app: 'hogarin',
    v: 1,
    kdf: { name: 'scrypt', ...KDF, salt: base64.encode(salt) },
    nonce: base64.encode(nonce),
    data: base64.encode(data),
  };
}

/** Descifra; lanza un error claro si el código no es el de la copia o el archivo no vale. */
export function decryptBackup(file: string, code: string): string {
  let parsed: EncryptedBackup;
  try {
    parsed = JSON.parse(file) as EncryptedBackup;
  } catch {
    throw new Error('El archivo no es una copia de Hogarín');
  }
  if (parsed?.app !== 'hogarin' || parsed.v !== 1) {
    throw new Error('El archivo no es una copia de Hogarín');
  }
  const { N, r, p, salt } = parsed.kdf ?? ({} as EncryptedBackup['kdf']);
  // Los parámetros vienen del archivo (0.88): uno manipulado con N enorme colgaría la app al
  // derivar la clave. Solo valen los de Hogarín, con algo de margen hacia arriba.
  const pow2 = Number.isInteger(N) && N >= 2 ** 10 && N <= 2 ** 16 && (N & (N - 1)) === 0;
  if (!pow2 || r !== 8 || !Number.isInteger(p) || p < 1 || p > 2 || typeof salt !== 'string') {
    throw new Error('El archivo no es una copia de Hogarín');
  }
  try {
    const k = key(code, base64.decode(salt), { N, r, p });
    const plain = gcm(k, base64.decode(parsed.nonce)).decrypt(base64.decode(parsed.data));
    return bytesText(plain);
  } catch {
    throw new Error('El código de recuperación no es el de esta copia');
  }
}
