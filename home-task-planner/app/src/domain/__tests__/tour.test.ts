import { padRect, tabRect, tourSteps } from '../tour';

describe('tutorial del primer acceso', () => {
  it('con tareas y sin nadie más enseña todo', () => {
    const keys = tourSteps({ name: 'Ana', hasRow: true, alone: true, joined: false }).map(
      (s) => s.key,
    );
    expect(keys).toEqual([
      'hola',
      'tarea',
      'hecha',
      'aplazar',
      'nueva',
      'habitaciones',
      'rutinas',
      'invitar',
      'listo',
    ]);
  });

  it('se salta lo que no aplica', () => {
    const steps = tourSteps({ name: 'Luis', hasRow: false, alone: false, joined: true });
    expect(steps.map((s) => s.key)).toEqual(['hola', 'nueva', 'habitaciones', 'rutinas', 'listo']);
    expect(steps[0].title).toBe('¡Hola, Luis! Soy Hogarín');
    expect(steps[0].body).not.toContain('preparado tus habitaciones');
  });

  it('calcula los huecos sin salirse de la pantalla', () => {
    const screen = { width: 400, height: 800 };
    expect(padRect({ x: 2, y: 100, width: 396, height: 60 }, 6, screen)).toEqual({
      x: 0,
      y: 94,
      width: 400,
      height: 72,
    });
    expect(tabRect('habitaciones', 740, 400)).toEqual({ x: 240, y: 740, width: 80, height: 56 });
  });
});
