import { cleanFeedback, isRateLimited, parseQueue, techInfo } from '../feedback';

describe('buzón de sugerencias', () => {
  const base = { clientId: 'c1', householdId: 'h1', kind: 'idea' as const, tech: null };

  it('recorta y no deja enviar un texto vacío', () => {
    expect(cleanFeedback({ ...base, body: '   ', contact: '' })).toBeNull();
    const d = cleanFeedback({ ...base, body: `  ${'a'.repeat(2100)} `, contact: '  ' });
    expect(d?.body).toHaveLength(2000);
    expect(d?.contact).toBeNull();
  });

  it('los datos técnicos no llevan el detalle de los errores', () => {
    const t = techInfo({
      app: '0.32.0',
      android: 34,
      model: 'Pixel 8',
      errors: [
        {
          at: '2026-12-15T10:00:00.000Z',
          source: 'sync',
          message: 'Fallo al subir\n«Limpiar el baño» en Casa',
        },
      ],
    });
    expect(t).toEqual({
      app: '0.32.0',
      android: '34',
      modelo: 'Pixel 8',
      errores: ['2026-12-15T10:00 sync: Fallo al subir'],
    });
  });

  it('la cola descarta lo que no entiende', () => {
    expect(parseQueue('nada')).toEqual([]);
    expect(
      parseQueue(JSON.stringify([{ ...base, body: 'Hola', contact: null }, { x: 1 }])),
    ).toEqual([{ ...base, body: 'Hola', contact: null }]);
    expect(isRateLimited('Ya has enviado 5 sugerencias hoy. ¡Gracias! Prueba mañana.')).toBe(true);
  });
});
