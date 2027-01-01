import { firstSteps } from '../firstSteps';
import {
  clampPeople,
  DEFAULT_COUNTS,
  HOUSEHOLD_KINDS,
  PETS,
  planPreview,
  planRooms,
  CUSTOM_ROOM_TASKS,
  customRoomName,
} from '../onboarding';

describe('bienvenida en 4 pasos (0.69)', () => {
  it('numera las habitaciones repetidas y quita las de 0', () => {
    const rooms = planRooms({ ...DEFAULT_COUNTS, bano: 2, lavadero: 0 }, [], 'normal', 1);
    expect(rooms.map((r) => r.name)).toEqual(['Cocina', 'Baño 1', 'Baño 2', 'Salón', 'Dormitorio']);
  });
  it('mascotas en su habitación y plantas en la terraza o el salón, sin repetir', () => {
    const rooms = planRooms({ salon: 1, terraza: 1 }, ['perro', 'gato', 'plantas'], 'normal', 1);
    const pets = rooms.find((r) => r.name === 'Mascotas')!;
    expect(pets.tasks.filter((t) => t.title === 'Poner pienso y agua')).toHaveLength(1);
    const terraza = rooms.find((r) => r.type === 'terraza')!;
    expect(terraza.tasks.filter((t) => t.title === 'Regar las plantas')).toHaveLength(1);
    expect(terraza.tasks.some((t) => t.title === 'Abonar las plantas')).toBe(true);
  });
  it('la exigencia y la gente cambian las frecuencias', () => {
    const f = (people: number, level: 'normal' | 'relaxed') =>
      planRooms({ bano: 1 }, [], level, people)[0].tasks.find((t) => t.title === 'Limpiar el baño')!
        .frequencyDays;
    expect(f(1, 'normal')).toBe(7);
    expect(f(1, 'relaxed')).toBe(11);
    expect(f(4, 'normal')).toBe(5);
  });
  it('la vista previa da tareas y minutos al día', () => {
    const rooms = planRooms(DEFAULT_COUNTS, [], 'normal', 2);
    const p = planPreview(rooms, 2);
    expect(p.tasks).toBe(rooms.reduce((n, r) => n + r.tasks.length, 0));
    expect(p.perDay).toBeGreaterThan(0);
    expect(p.perPerson).toBe(Math.round(p.perDay / 2));
  });
});

describe('quién vive en casa (0.101, SB2)', () => {
  it('el número de personas va de 1 a 8 y solo «Solo yo» y «Pareja» lo fijan', () => {
    expect(clampPeople(0)).toBe(1);
    expect(clampPeople(12)).toBe(8);
    expect(HOUSEHOLD_KINDS.filter((k) => k.people).map((k) => k.value)).toEqual(['solo', 'pareja']);
    expect(HOUSEHOLD_KINDS.map((k) => k.label)).toContain('Otra convivencia');
  });
  it('«Otra mascota» añade comida y su espacio en Mascotas', () => {
    const pets = planRooms({ salon: 1 }, ['mascota'], 'normal', 1).find(
      (r) => r.name === 'Mascotas',
    )!;
    expect(pets.tasks.map((t) => t.title)).toEqual(['Poner comida y agua', 'Limpiar su espacio']);
    expect(PETS).toEqual(['perro', 'gato', 'mascota']);
  });
  it('con 6 personas la vista previa reparte entre 6', () => {
    const rooms = planRooms(DEFAULT_COUNTS, [], 'normal', 6);
    const p = planPreview(rooms, 6);
    expect(p.people).toBe(6);
    expect(p.perPerson).toBe(Math.round(p.perDay / 6));
  });
});

describe('primeros pasos', () => {
  const none = { task: false, notify: false, people: false, routine: false, widget: false };
  it('invitar o, si te has unido, mirar el reparto', () => {
    expect(firstSteps({ joined: false, done: none })[2].label).toBe('Invita a quien vive contigo');
    expect(firstSteps({ joined: true, done: none })[2].label).toBe('Mira el reparto');
  });

  it('en el navegador no pide avisos ni widget (versión web, 0.112)', () => {
    const keys = firstSteps({ joined: false, done: none, web: true }).map((s) => s.key);
    expect(keys).toEqual(['task', 'people', 'routine']);
  });
});

describe('habitaciones propias en el alta (0.109, tablero 55, PA1 A)', () => {
  it('entran en el plan como «otra» con quitar el polvo y aspirar', () => {
    const plan = planRooms({ cocina: 1 }, [], 'normal', 2, ['Estudio']);
    const room = plan.find((r) => r.name === 'Estudio')!;
    expect(room.type).toBe('otra');
    expect(room.tasks.map((t) => t.title)).toEqual(CUSTOM_ROOM_TASKS.map((t) => t.title));
    expect(planPreview(plan, 2).tasks).toBe(
      planPreview(planRooms({ cocina: 1 }, [], 'normal', 2), 2).tasks + 2,
    );
  });

  it('el nombre se limpia y no puede repetir otra habitación', () => {
    expect(customRoomName('  Garaje   grande ', ['Cocina'])).toBe('Garaje grande');
    expect(customRoomName('cocina', ['Cocina'])).toBeNull();
    expect(customRoomName('   ', [])).toBeNull();
  });
});
