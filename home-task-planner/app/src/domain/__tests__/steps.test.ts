import { cleanSteps, planSteps, stepProgress, stepsLabel, MAX_STEPS } from '../steps';

const row = (id: string, title: string, position: number, checkedAt: string | null = null) => ({
  id,
  title,
  position,
  checkedAt,
});

describe('pasos de una tarea', () => {
  it('limpia lo escrito', () => {
    expect(
      cleanSteps([
        { id: null, title: '  Limpiar   el espejo ' },
        { id: null, title: '   ' },
        { id: 'a', title: 'x'.repeat(200) },
      ]),
    ).toEqual([
      { id: null, title: 'Limpiar el espejo' },
      { id: 'a', title: 'x'.repeat(80) },
    ]);
    const many = Array.from({ length: 30 }, (_, i) => ({ id: null, title: `Paso ${i}` }));
    expect(cleanSteps(many)).toHaveLength(MAX_STEPS);
  });

  it('calcula los cambios conservando los que siguen', () => {
    const existing = [row('a', 'Espejo', 0, 'x'), row('b', 'Lavabo', 1), row('c', 'Suelo', 2)];
    const changes = planSteps(existing, [
      { id: 'b', title: 'Lavabo' },
      { id: 'a', title: 'Espejo' },
      { id: null, title: 'Váter' },
    ]);
    expect(changes.update).toEqual([
      { id: 'b', title: 'Lavabo', position: 0 },
      { id: 'a', title: 'Espejo', position: 1 },
    ]);
    expect(changes.insert).toEqual([{ title: 'Váter', position: 2 }]);
    expect(changes.remove).toEqual(['c']);
    // Sin cambios, nada que hacer.
    expect(planSteps(existing, existing)).toEqual({ insert: [], update: [], remove: [] });
    // Un id repetido o desconocido se trata como paso nuevo.
    expect(
      planSteps(existing, [
        { id: 'a', title: 'Espejo' },
        { id: 'a', title: 'Otra vez' },
        { id: 'zz', title: 'Nuevo' },
      ]).insert,
    ).toEqual([
      { title: 'Otra vez', position: 1 },
      { title: 'Nuevo', position: 2 },
    ]);
  });

  it('cuenta los marcados', () => {
    const p = stepProgress([row('a', 'A', 0, 'x'), row('b', 'B', 1)]);
    expect(p).toEqual({ done: 1, total: 2 });
    expect(stepsLabel(p)).toBe('1/2 pasos');
    expect(stepsLabel({ done: 0, total: 1 })).toBe('0/1 paso');
    expect(stepsLabel({ done: 0, total: 0 })).toBe('');
    expect(stepsLabel(undefined)).toBe('');
  });
});
