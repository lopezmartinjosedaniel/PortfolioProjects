import { notesSince, parseLatest, pendingUpdate, shouldCheck } from '../appVersion';

import notes from '../../../novedades.json';

const NOTES = [
  { version: '0.15.0', cambios: ['c'] },
  { version: '0.14.0', cambios: ['b'] },
  { version: '0.13.0', cambios: ['a'] },
];

describe('versiones de la app', () => {
  it('lee la versión de la página de descarga', () => {
    expect(parseLatest({ version: '0.14.0', apk: 'x' })).toBe('0.14.0');
    expect(parseLatest({ version: 'v1' })).toBeNull();
    expect(parseLatest(null)).toBeNull();
    expect(parseLatest('<html>')).toBeNull();
  });

  it('avisa solo si la última es más nueva y no se dijo «Ahora no» a ella', () => {
    expect(pendingUpdate('0.14.0', '0.13.0', null)).toBe('0.14.0');
    expect(pendingUpdate('0.13.0', '0.13.0', null)).toBeNull();
    expect(pendingUpdate('0.12.0', '0.13.0', null)).toBeNull();
    expect(pendingUpdate(null, '0.13.0', null)).toBeNull();
    expect(pendingUpdate('0.14.0', '0.13.0', '0.14.0')).toBeNull();
    // Si sale otra más nueva, vuelve a avisar.
    expect(pendingUpdate('0.15.0', '0.13.0', '0.14.0')).toBe('0.15.0');
  });

  it('no pregunta más de una vez cada 6 h', () => {
    const now = new Date('2026-12-08T18:00:00Z');
    expect(shouldCheck(null, now)).toBe(true);
    expect(shouldCheck('2026-12-08T13:00:00Z', now)).toBe(false);
    expect(shouldCheck('2026-12-08T11:59:00Z', now)).toBe(true);
    expect(shouldCheck('basura', now)).toBe(true);
  });

  it('enseña las novedades de lo instalado desde la última vista', () => {
    expect(notesSince(NOTES, '0.13.0', '0.15.0').map((n) => n.version)).toEqual([
      '0.15.0',
      '0.14.0',
    ]);
    expect(notesSince(NOTES, '0.14.0', '0.14.0')).toEqual([]);
    expect(notesSince(NOTES, null, '0.15.0')).toEqual([]);
  });

  it('novedades.json va de la más nueva a la más antigua y sin versiones repetidas', () => {
    const versions = (notes as { version: string }[]).map((n) => n.version);
    expect(new Set(versions).size).toBe(versions.length);
    expect(notesSince(notes, '0.0.0', versions[0]).map((n) => n.version)).toEqual(versions);
  });
});
