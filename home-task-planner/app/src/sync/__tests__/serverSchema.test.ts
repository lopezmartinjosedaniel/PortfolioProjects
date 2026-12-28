import { readdirSync } from 'fs';
import { join } from 'path';

import {
  appUpdateError,
  compareVersions,
  parseAppUpdate,
  requiredAppVersion,
  REQUIRED_MIGRATIONS,
  missingMigrations,
  missingMigrationsError,
  parseMissingMigrations,
} from '../serverSchema';

describe('estado del servidor', () => {
  it('la app conoce todos los archivos de supabase/migrations', () => {
    const files = readdirSync(join(__dirname, '../../../../supabase/migrations'))
      .filter((f) => f.endsWith('.sql'))
      .sort();
    expect([...REQUIRED_MIGRATIONS]).toEqual(files);
  });

  it('con todo aplicado no falta nada', () => {
    expect(missingMigrations({ known: [...REQUIRED_MIGRATIONS], missing: [] })).toEqual([]);
  });

  it('dice qué falta, también una migración saltada del medio', () => {
    expect(
      missingMigrations({
        known: [...REQUIRED_MIGRATIONS],
        missing: ['20261208000000_planificar.sql'],
      }),
    ).toEqual(['20261208000000_planificar.sql']);
  });

  it('un servidor que no conoce una migración nueva de la app la da por pendiente', () => {
    const known = REQUIRED_MIGRATIONS.slice(0, -1);
    expect(missingMigrations({ known: [...known], missing: [] })).toEqual([
      REQUIRED_MIGRATIONS[REQUIRED_MIGRATIONS.length - 1],
    ]);
  });

  it('sin schema_status() faltan la migración que la crea y las siguientes', () => {
    expect(missingMigrations(null)).toEqual(
      REQUIRED_MIGRATIONS.filter((m) => m >= '20261212000000_estado_servidor.sql'),
    );
    expect(missingMigrations(null)[0]).toBe('20261212000000_estado_servidor.sql');
  });

  it('el error lleva los archivos y se puede leer', () => {
    const e = missingMigrationsError(['a.sql', 'b.sql']);
    expect(parseMissingMigrations(e.message)).toEqual(['a.sql', 'b.sql']);
    expect(parseMissingMigrations('otro error')).toBeNull();
  });
});

describe('versión mínima de la app', () => {
  const status = { known: [], missing: [], min_app: '0.8.0' };

  it('compara versiones por números, no por texto', () => {
    expect(compareVersions('0.10.0', '0.9.0')).toBeGreaterThan(0);
    expect(compareVersions('0.8', '0.8.0')).toBe(0);
    expect(compareVersions('0.7.5', '0.8.0')).toBeLessThan(0);
  });

  it('pide actualizar solo si la app es más antigua que el mínimo', () => {
    expect(requiredAppVersion(status, '0.7.0')).toBe('0.8.0');
    expect(requiredAppVersion(status, '0.8.0')).toBeNull();
    expect(requiredAppVersion(status, '0.10.0')).toBeNull();
    expect(requiredAppVersion({ known: [], missing: [] }, '0.1.0')).toBeNull();
    expect(requiredAppVersion(null, '0.1.0')).toBeNull();
  });

  it('el error lleva la versión que hace falta', () => {
    expect(parseAppUpdate(appUpdateError('0.7.0', '0.8.0').message)).toBe('0.8.0');
    expect(parseAppUpdate('otro')).toBeNull();
  });
});
