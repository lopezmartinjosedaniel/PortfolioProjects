import { routineRow } from '../routineRow';

const base = {
  enabled: true,
  activeToday: true,
  pendingCount: 2,
  doneCount: 2,
  taskCount: 4,
  pendingMinutes: 10,
  time: '7:30',
  days: 'Todos los días',
};

describe('rutinas en filas (0.61)', () => {
  it('las de hoy, con progreso y «Seguir» si ya empezó', () => {
    expect(routineRow(base)).toEqual({
      today: true,
      meta: '7:30 · 2 tareas · ~10 min',
      progress: 0.5,
      cta: 'Seguir',
    });
    expect(routineRow({ ...base, doneCount: 0 }).cta).toBe('Empezar');
    expect(routineRow({ ...base, pendingCount: 0 })).toMatchObject({
      meta: '7:30 · hecha hoy',
      cta: null,
    });
  });

  it('las de otros días y las desactivadas van abajo', () => {
    expect(routineRow({ ...base, activeToday: false })).toMatchObject({
      today: false,
      meta: 'Todos los días · 7:30 · 4 tareas',
    });
    expect(routineRow({ ...base, enabled: false })).toMatchObject({
      today: false,
      meta: 'Desactivada · 4 tareas',
    });
  });
});
