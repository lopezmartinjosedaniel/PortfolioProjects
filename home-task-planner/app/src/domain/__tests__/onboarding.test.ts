import { firstSteps } from '../firstSteps';
import { DEFAULT_COUNTS, planPreview, planRooms } from '../onboarding';

describe('bienvenida en 4 pasos (0.69)', () => {
  it('numera las habitaciones repetidas y quita las de 0', () => {
    const rooms = planRooms({ ...DEFAULT_COUNTS, bano: 2, lavadero: 0 }, [], 'normal', 'solo');
    expect(rooms.map((r) => r.name)).toEqual(['Cocina', 'Baño 1', 'Baño 2', 'Salón', 'Dormitorio']);
  });
  it('mascotas en su habitación y plantas en la terraza o el salón, sin repetir', () => {
    const rooms = planRooms(
      { salon: 1, terraza: 1 },
      ['perro', 'gato', 'plantas'],
      'normal',
      'solo',
    );
    const pets = rooms.find((r) => r.name === 'Mascotas')!;
    expect(pets.tasks.filter((t) => t.title === 'Poner pienso y agua')).toHaveLength(1);
    const terraza = rooms.find((r) => r.type === 'terraza')!;
    expect(terraza.tasks.filter((t) => t.title === 'Regar las plantas')).toHaveLength(1);
    expect(terraza.tasks.some((t) => t.title === 'Abonar las plantas')).toBe(true);
  });
  it('la exigencia y la gente cambian las frecuencias', () => {
    const f = (kind: 'solo' | 'familia', level: 'normal' | 'relaxed') =>
      planRooms({ bano: 1 }, [], level, kind)[0].tasks.find((t) => t.title === 'Limpiar el baño')!
        .frequencyDays;
    expect(f('solo', 'normal')).toBe(7);
    expect(f('solo', 'relaxed')).toBe(11);
    expect(f('familia', 'normal')).toBe(5);
  });
  it('la vista previa da tareas y minutos al día', () => {
    const rooms = planRooms(DEFAULT_COUNTS, [], 'normal', 'pareja');
    const p = planPreview(rooms, 'pareja');
    expect(p.tasks).toBe(rooms.reduce((n, r) => n + r.tasks.length, 0));
    expect(p.perDay).toBeGreaterThan(0);
    expect(p.perPerson).toBe(Math.round(p.perDay / 2));
  });
});

describe('primeros pasos', () => {
  const none = { task: false, notify: false, people: false, routine: false, widget: false };
  it('invitar o, si te has unido, mirar el reparto', () => {
    expect(firstSteps({ joined: false, done: none })[2].label).toBe('Invita a quien vive contigo');
    expect(firstSteps({ joined: true, done: none })[2].label).toBe('Mira el reparto');
  });
});
