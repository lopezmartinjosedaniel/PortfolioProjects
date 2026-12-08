import { randomBytes } from 'node:crypto';

import { decryptBackup, encryptBackup } from '../backupCrypto';
import {
  formatRecoveryCode,
  generateRecoveryCode,
  isValidRecoveryCode,
  normalizeRecoveryCode,
} from '../recovery';

const random = (n: number) => new Uint8Array(randomBytes(n));

describe('código de recuperación', () => {
  it('20 símbolos sin ambiguos, en grupos de 4', () => {
    const code = generateRecoveryCode(random);
    expect(code).toMatch(/^([A-HJKMNP-TW-Z2-9]{4}-){4}[A-HJKMNP-TW-Z2-9]{4}$/);
    expect(isValidRecoveryCode(code)).toBe(true);
    expect(generateRecoveryCode(random)).not.toBe(code);
  });

  it('acepta el código escrito de cualquier manera', () => {
    expect(normalizeRecoveryCode('abcd efgh-jkmn')).toBe('ABCDEFGHJKMN');
    expect(formatRecoveryCode('abcdefghjkmnpqrstwxy')).toBe('ABCD-EFGH-JKMN-PQRS-TWXY');
    expect(isValidRecoveryCode('abcd efgh jkmn pqrs twxy')).toBe(true);
    expect(isValidRecoveryCode('ABCD-EFGH-JKMN-PQRS-TWX0')).toBe(false);
  });
});

describe('copia cifrada', () => {
  const code = 'ABCD-EFGH-JKMN-PQRS-TWXY';
  const json = JSON.stringify({ hogar: 'Casa de Ñandú', tareas: ['Fregar el baño 🧽'] });

  it('se descifra con el mismo código, aunque se escriba distinto', () => {
    const file = JSON.stringify(encryptBackup(json, code, random));
    expect(file).not.toContain('Casa');
    expect(JSON.parse(decryptBackup(file, 'abcd efgh jkmn pqrs twxy'))).toEqual(JSON.parse(json));
  });

  it('con otro código o un archivo cualquiera, da un error claro', () => {
    const file = JSON.stringify(encryptBackup(json, code, random));
    expect(() => decryptBackup(file, 'ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ')).toThrow('no es el de esta copia');
    expect(() => decryptBackup('{"hola":1}', code)).toThrow('no es una copia');
    expect(() => decryptBackup('no json', code)).toThrow('no es una copia');
  });
});
