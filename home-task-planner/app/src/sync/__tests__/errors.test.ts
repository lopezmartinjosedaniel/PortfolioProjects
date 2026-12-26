import { explainError } from '../errors';

describe('errores comprensibles', () => {
  it.each([
    ['Anonymous sign-ins are disabled', 'El servidor no deja entrar sin cuenta', 'retry'],
    [
      'value "1796654258973" is out of range for type integer',
      'Al servidor le falta una actualización',
      'retry',
    ],
    [
      'Could not find the function public.sync_pull(p_cursor, p_household) in the schema cache',
      'Al servidor le falta una actualización',
      'retry',
    ],
    ['TypeError: Network request failed', 'Sin conexión con el servidor', 'retry'],
    ['No perteneces a este hogar', 'Este móvil ya no tiene acceso al hogar', 'recover'],
    ['Invalid API key', 'La app no está bien conectada al servidor', 'none'],
    [
      'Demasiados hogares nuevos hoy',
      'Hoy ya se han creado muchos hogares desde este móvil',
      'none',
    ],
    [
      'El hogar de la copia sigue en el servidor, pero tu código ya no vale. Pide una invitación.',
      'Falta una invitación para volver al hogar',
      'none',
    ],
  ])('«%s» → %s', (raw, title, action) => {
    const e = explainError(new Error(raw));
    expect(e.title).toBe(title);
    expect(e.action).toBe(action);
  });

  it('guarda el detalle técnico en inglés, pero no repite el español', () => {
    expect(explainError(new Error('Anonymous sign-ins are disabled')).detail).toBe(
      'Anonymous sign-ins are disabled',
    );
    expect(explainError(new Error('No perteneces a este hogar')).detail).toBeNull();
  });

  it('un error desconocido lleva su texto como detalle', () => {
    const e = explainError('algo raro');
    expect(e.title).toBe('No se ha podido completar');
    expect(e.detail).toBe('algo raro');
  });
});

describe('migraciones que faltan', () => {
  it('dice qué archivos ejecutar', () => {
    const e = explainError(
      new Error('Al servidor le faltan migraciones: 20261208000000_planificar.sql'),
    );
    expect(e.title).toBe('Al servidor le falta una actualización');
    expect(e.help).toContain('este archivo de supabase/migrations: 20261208000000_planificar.sql');
    expect(e.action).toBe('retry');
  });
});

describe('app antigua', () => {
  it('pide instalar la versión nueva', () => {
    const e = explainError(
      new Error(
        'Esta versión de la app es antigua; hace falta la 0.8.0 o posterior (tienes la 0.7.0)',
      ),
    );
    expect(e.title).toBe('Hay que actualizar la app');
    expect(e.help).toContain('Instala la 0.8.0 o posterior');
  });
});
