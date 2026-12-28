import { skipStats, type SkipRecord } from '../skips';

const r = (
  taskId: string,
  title: string,
  reason: SkipRecord['reason'],
  note: string | null = null,
) => ({
  taskId,
  title,
  reason,
  note,
});

describe('estadísticas de tareas eliminadas', () => {
  it('cuenta por motivo, ordena las tareas y aconseja según el motivo', () => {
    const s = skipStats([
      r('a', 'Limpiar cristales', 'not_needed'),
      r('a', 'Limpiar cristales', 'not_needed'),
      r('a', 'Limpiar cristales', 'no_time'),
      r('b', 'Planchar', 'no_time'),
      r('b', 'Planchar', 'no_time'),
      r('c', 'Regar', 'other', 'Ha llovido'),
    ]);
    expect(s.total).toBe(6);
    expect(s.reasons).toEqual([
      { reason: 'no_time', count: 3 },
      { reason: 'not_needed', count: 2 },
      { reason: 'other', count: 1 },
    ]);
    expect(s.top.map((t) => [t.title, t.count, t.reason])).toEqual([
      ['Limpiar cristales', 3, 'not_needed'],
      ['Planchar', 2, 'no_time'],
      ['Regar', 1, 'other'],
    ]);
    expect(s.advice.map((a) => [a.taskId, a.action])).toEqual([
      ['a', 'edit'],
      ['b', 'reparto'],
    ]);
    expect(s.advice[0].text).toContain('espaciarla');
    expect(s.notes).toEqual(['Ha llovido']);
  });

  it('sin nada, vacío; en empate de motivos gana el primero de la lista', () => {
    expect(skipStats([]).total).toBe(0);
    const s = skipStats([r('a', 'X', 'not_needed'), r('a', 'X', 'no_time')]);
    expect(s.top[0].reason).toBe('no_time');
    expect(s.reasons[0].reason).toBe('no_time');
  });
});
