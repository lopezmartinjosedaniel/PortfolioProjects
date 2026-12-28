import { licenseText, searchLicenses, type LicenseInventory } from '../licenses';

const inv: LicenseInventory = {
  packages: [
    { name: 'react-native', version: '0.88.1', license: 'MIT', text: 'a' },
    { name: 'drizzle-orm', version: '0.45.4', license: 'Apache-2.0', text: null },
    { name: 'Ñandú', version: '1.0.0', license: 'ISC', text: 'zz' },
  ],
  texts: { a: 'MIT License\n\nCopyright (c) Meta' },
};

describe('licencias de terceros (LC1)', () => {
  it('busca por nombre sin tildes ni mayúsculas, y por licencia', () => {
    expect(searchLicenses(inv.packages, '').length).toBe(3);
    expect(searchLicenses(inv.packages, 'NATIVE').map((p) => p.name)).toEqual(['react-native']);
    expect(searchLicenses(inv.packages, 'nandu').map((p) => p.name)).toEqual(['Ñandú']);
    expect(searchLicenses(inv.packages, 'apache').map((p) => p.name)).toEqual(['drizzle-orm']);
  });

  it('da el texto del archivo, o explica cuál es la licencia si no lo hay', () => {
    expect(licenseText(inv, inv.packages[0])).toContain('Copyright (c) Meta');
    expect(licenseText(inv, inv.packages[1])).toContain('Apache-2.0');
    expect(licenseText(inv, inv.packages[2])).toContain('ISC');
  });

  it('el inventario de la app tiene el formato esperado', () => {
    const real = require('@/legal/licencias.json') as LicenseInventory;
    expect(Array.isArray(real.packages)).toBe(true);
    expect(typeof real.texts).toBe('object');
    for (const p of real.packages) expect(p.text === null || p.text in real.texts).toBe(true);
  });
});
