import { healthAlerts, type ServerHealth } from '../serverHealth';

const base: ServerHealth = {
  households: 10,
  households_active: 8,
  households_new: 2,
  people_seen: 20,
  pushes: 40,
  push_devices: 15,
  feedback: 1,
  feedback_unsent: 0,
  errors: 3,
  errors_prev: 2,
  error_installs: 2,
  sync_errors: 1,
  sync_error_installs: 1,
  installs: 30,
  db_mb: 40,
};

describe('salud del servidor (0.105, MO2)', () => {
  it('sin nada raro, todo en orden', () => {
    expect(healthAlerts(base)).toEqual([{ level: 'ok', text: 'Todo en orden' }]);
  });

  it('avisa de sugerencias sin correo, sincronización, picos de errores y espacio', () => {
    const texts = healthAlerts(
      {
        ...base,
        feedback_unsent: 2,
        sync_error_installs: 9,
        errors: 200,
        errors_prev: 10,
        db_mb: 420,
      },
      500,
    ).map((a) => a.text);
    expect(texts).toEqual([
      '2 sugerencias no han salido por correo (¿clave de Resend?)',
      'Errores al sincronizar en 9 de 30 instalaciones',
      'Los errores de la app se han disparado frente al periodo anterior',
      'La base ocupa 420 MB, más del 80 % del plan',
    ]);
  });

  it('pocos errores de sincronización no son un pico', () => {
    expect(healthAlerts({ ...base, sync_error_installs: 5, installs: 6 })[0].level).toBe('ok');
  });
});
