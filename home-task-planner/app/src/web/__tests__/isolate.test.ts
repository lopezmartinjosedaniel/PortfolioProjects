import { safeRoute } from '../isolate';

describe('rutas de la versión web (0.112)', () => {
  it('solo acepta rutas de la propia app', () => {
    expect(safeRoute('unirse')).toBe('unirse');
    expect(safeRoute('dispositivo-nuevo')).toBe('dispositivo-nuevo');
    expect(safeRoute('tarea/abc-123')).toBe('tarea/abc-123');
    expect(safeRoute(null)).toBeNull();
    expect(safeRoute('//otro.sitio')).toBeNull();
    expect(safeRoute('https://otro.sitio')).toBeNull();
    expect(safeRoute('../x')).toBeNull();
    expect(safeRoute('a b')).toBeNull();
  });
});
