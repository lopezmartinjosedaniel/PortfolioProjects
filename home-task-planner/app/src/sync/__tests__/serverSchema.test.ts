import { readdirSync } from 'fs';
import { join } from 'path';

import {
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

  it('sin schema_status() falta al menos la migración que la crea', () => {
    expect(missingMigrations(null)).toEqual(['20261212000000_estado_servidor.sql']);
  });

  it('el error lleva los archivos y se puede leer', () => {
    const e = missingMigrationsError(['a.sql', 'b.sql']);
    expect(parseMissingMigrations(e.message)).toEqual(['a.sql', 'b.sql']);
    expect(parseMissingMigrations('otro error')).toBeNull();
  });
});
