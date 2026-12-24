import { padRect, tourSteps } from '../tour';

describe('tutorial del primer acceso', () => {
  it('cada paso es un caso de uso en su pantalla, con algo que resaltar allí', () => {
    const steps = tourSteps({
      name: 'Ana',
      rowTitle: 'Fregar los platos',
      alone: true,
      joined: false,
    });
    expect(steps.map((s) => [s.key, s.route, s.target])).toEqual([
      ['hola', '/', null],
      ['hecha', '/', 'hoy.row'],
      ['barra', '/', 'hoy.row'],
      ['aplazar', '/', 'hoy.row'],
      ['nueva', '/', 'hoy.add'],
      ['atajos', '/', 'hoy.fab'],
      ['urgente', '/habitaciones', 'habitaciones.room'],
      ['calendario', '/calendario', 'calendario.week'],
      ['rutina', '/rutinas', 'rutinas.new'],
      ['invitar', '/hogar', 'hogar.people'],
      ['listo', '/', null],
    ]);
    // Habla de la tarea que tiene delante.
    expect(steps[1].title).toBe('¿Ya has hecho «Fregar los platos»?');
    expect(steps[3].title).toBe('¿Hoy no te da tiempo a «Fregar los platos»?');
  });

  it('sin tareas se salta la fila; en un hogar compartido enseña el reparto', () => {
    const steps = tourSteps({ name: 'Luis', rowTitle: null, alone: false, joined: true });
    const keys = steps.map((s) => s.key);
    expect(keys).not.toContain('hecha');
    expect(keys).not.toContain('barra');
    expect(keys).not.toContain('invitar');
    expect(keys).toContain('reparto');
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
  });
});

describe('tutorial corto (0.69)', () => {
  it('tras crear el hogar: hola, hecha, nueva y listo', () => {
    const steps = tourSteps({
      name: 'Ana',
      rowTitle: 'Fregar',
      alone: true,
      joined: false,
      short: true,
    });
    expect(steps.map((s) => s.key)).toEqual(['hola', 'hecha', 'nueva', 'listo']);
    expect(steps.at(-1)?.body).toContain('Primeros pasos');
  });
});
