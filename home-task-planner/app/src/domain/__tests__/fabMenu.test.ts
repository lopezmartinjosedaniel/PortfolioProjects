import { fabItems } from '../fabMenu';

describe('menú de Hogarín (0.38)', () => {
  it('sin nada urgente ni rutinas: crear, cronometrar y preguntar', () => {
    const items = fabItems({
      urgentRooms: 0,
      urgentTasks: 0,
      routinesToday: 0,
      timerRunning: false,
    });
    expect(items.map((i) => i.label)).toEqual([
      'Nueva tarea',
      'Cronometrar',
      'Pregúntale a Hogarín',
    ]);
  });

  it('«Nueva tarea» va siempre primero; lo urgente y la rutina solo si hay', () => {
    const items = fabItems({
      urgentRooms: 2,
      urgentTasks: 5,
      routinesToday: 1,
      timerRunning: true,
    });
    expect(items.map((i) => i.key)).toEqual(['new', 'urgent', 'routine', 'timer', 'ask']);
    expect(items[1].hint).toBe('2 habitaciones');
    expect(items[3].label).toBe('Ver el temporizador');
    expect(
      fabItems({ urgentRooms: 1, urgentTasks: 1, routinesToday: 0, timerRunning: false })[1].hint,
    ).toBe('1 tarea');
  });
});
