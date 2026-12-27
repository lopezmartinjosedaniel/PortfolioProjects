import { generateRecoveryCode, normalizeRecoveryCode } from '../recovery';
import { redact } from '../redact';

describe('el registro no guarda secretos (0.58)', () => {
  it('tapa sesiones', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcDEF123_-xyz';
    expect(redact(`fallo con ${jwt} al pedir`)).toBe('fallo con [sesión] al pedir');
    expect(redact('Authorization: Bearer abc.def-123')).toBe('Authorization: Bearer [sesión]');
  });

  it('tapa invitaciones', () => {
    const token = '0123456789abcdef0123456789abcdef';
    expect(redact(`hogarin://unirse?t=${token}`)).toBe('hogarin://unirse?t=[oculto]');
    expect(redact(`…/hogarin/#t=${token}`)).toBe('…/hogarin/#t=[oculto]');
    expect(redact(`token ${token} no vale`)).toBe('token [token] no vale');
  });

  it('tapa códigos de recuperación, con o sin guiones', () => {
    const code = generateRecoveryCode((n) =>
      Uint8Array.from({ length: n }, (_, i) => (i * 37) % 251),
    );
    expect(redact(`código ${code}.`)).toBe('código [código].');
    expect(redact(`código ${normalizeRecoveryCode(code)}`)).toBe('código [código]');
  });

  it('deja el resto como está', () => {
    const text = 'Sincronizado (3 cambios por subir, 120 ms) · tarea t-123 · 2026-12-23T10:00:00Z';
    expect(redact(text)).toBe(text);
  });
});
