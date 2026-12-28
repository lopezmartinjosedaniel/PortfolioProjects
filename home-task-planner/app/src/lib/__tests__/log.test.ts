import { createTestDb } from '@/test/testDb';

import { clearLog, formatLog, log, LOG_KEEP, readLog, setLogSink } from '../log';

afterEach(() => setLogSink(null));

describe('registro', () => {
  it('guarda entradas y las devuelve de la más nueva a la más antigua', () => {
    const db = createTestDb();
    setLogSink(db);
    log.info('sync', 'empieza');
    log.error('sync', 'falla', new Error('sin red'));
    const entries = readLog(db);
    expect(entries.map((e) => [e.level, e.message])).toEqual([
      ['error', 'falla'],
      ['info', 'empieza'],
    ]);
    expect(entries[0].detail).toContain('Error: sin red');
    const text = formatLog(entries, 'Hogarín 0.16.0');
    expect(text.split('\n')[0]).toBe('Hogarín 0.16.0');
    expect(text).toContain('ERROR [sync] falla');
    clearLog(db);
    expect(readLog(db)).toEqual([]);
  });

  it('sin base de datos no hace nada', () => {
    expect(() => log.warn('x', 'y')).not.toThrow();
  });

  it('borra lo más antiguo para no crecer sin límite', () => {
    const db = createTestDb();
    setLogSink(db);
    for (let i = 0; i < LOG_KEEP + 60; i++) log.info('t', `m${i}`);
    const all = readLog(db, LOG_KEEP + 100);
    expect(all.length).toBeLessThanOrEqual(LOG_KEEP + 50);
    expect(all[0].message).toBe(`m${LOG_KEEP + 59}`);
  });
});
