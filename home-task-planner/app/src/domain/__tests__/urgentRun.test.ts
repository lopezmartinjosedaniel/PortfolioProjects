import {
  roomOfRun,
  roomRunId,
  urgentSummary,
  urgentTasks,
  type UrgentCandidate,
} from '../urgentRun';

const task = (over: Partial<UrgentCandidate>): UrgentCandidate => ({
  id: 'x',
  roomId: 'cocina',
  title: 'Tarea',
  status: 'overdue',
  urgency: 1,
  doneTodayId: null,
  estMinutes: 10,
  ...over,
});

describe('Hacer lo urgente', () => {
  it('el id del recorrido distingue habitaciones de rutinas', () => {
    expect(roomOfRun(roomRunId('r1'))).toBe('r1');
    expect(roomOfRun('rutina-1')).toBeNull();
    expect(roomOfRun(null)).toBeNull();
  });

  it('elige lo vencido y lo de hoy sin hacer de la habitación, vencido primero', () => {
    const views = [
      task({ id: 'hoy', status: 'today', urgency: 5 }),
      task({ id: 'vencida-poco', urgency: 1.2 }),
      task({ id: 'vencida-mucho', urgency: 2 }),
      task({ id: 'hecha', doneTodayId: 'c1' }),
      task({ id: 'luego', status: 'upcoming' }),
      task({ id: 'otra-hab', roomId: 'bano' }),
    ];
    expect(urgentTasks(views, 'cocina').map((t) => t.id)).toEqual([
      'vencida-mucho',
      'vencida-poco',
      'hoy',
    ]);
    expect(urgentTasks(views, 'salon')).toEqual([]);
  });

  it('resume tareas y minutos', () => {
    expect(urgentSummary([{ estMinutes: 10 }, { estMinutes: 15 }])).toBe('2 tareas · ~25 min');
    expect(urgentSummary([{ estMinutes: 5 }])).toBe('1 tarea · ~5 min');
  });
});
