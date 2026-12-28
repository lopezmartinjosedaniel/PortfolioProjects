import { houseLine, roomLine } from '../roomLine';

const today = '2026-12-23';

describe('fila compacta de una habitación (0.60)', () => {
  it('lo vencido primero, con la tarea siguiente', () => {
    expect(
      roomLine(
        {
          taskCount: 3,
          pending: 2,
          overdue: 1,
          next: { title: 'Fregar el suelo', due: '2026-12-20' },
        },
        today,
      ),
    ).toEqual({ text: '1 vencida · Fregar el suelo, hoy', tone: 'overdue' });
  });

  it('lo de hoy y, si no hay nada, al día con lo siguiente', () => {
    expect(
      roomLine(
        { taskCount: 2, pending: 1, overdue: 0, next: { title: 'Aspirar', due: today } },
        today,
      ),
    ).toEqual({ text: '1 para hoy · Aspirar', tone: 'pending' });
    expect(roomLine({ taskCount: 1, pending: 0, overdue: 0, next: null }, today).text).toBe(
      'Al día',
    );
    expect(roomLine({ taskCount: 0, pending: 0, overdue: 0, next: null }, today).text).toBe(
      'Sin tareas',
    );
  });

  it('el resumen de la casa cabe en una línea', () => {
    expect(houseLine({ done: 0, due: 5, worst: ['Baño', 'Cocina'] })).toBe(
      '0 de 5 hoy · Baño y Cocina, lo primero',
    );
    expect(houseLine({ done: 0, due: 0, worst: [] })).toBe('Nada vencido ni para hoy');
    expect(houseLine({ done: 5, due: 5, worst: [] })).toBe('5 de 5 hoy · todo hecho');
  });
});
