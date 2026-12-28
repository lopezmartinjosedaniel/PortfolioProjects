import { suggestedFrequency, type Strictness } from './suggestions';
import { roomTemplate, type RoomType, type TaskTemplate } from './templates';
import { typicalMinutes } from './typicalMinutes';

/**
 * Bienvenida en 4 pasos (0.69, aprobada en el lienzo, tablero 21): quién vive, habitaciones con
 * número, mascotas y plantas, y exigencia, con una vista previa del plan antes de crear.
 */
export type HouseholdKind = 'solo' | 'pareja' | 'familia' | 'piso';

export const HOUSEHOLD_KINDS: { value: HouseholdKind; label: string; people: number }[] = [
  { value: 'solo', label: 'Yo solo/a', people: 1 },
  { value: 'pareja', label: 'En pareja', people: 2 },
  { value: 'familia', label: 'Familia con niños', people: 4 },
  { value: 'piso', label: 'Piso compartido', people: 3 },
];

export type RoomCounts = Partial<Record<Exclude<RoomType, 'otra'>, number>>;

export const DEFAULT_COUNTS: RoomCounts = {
  cocina: 1,
  bano: 1,
  salon: 1,
  dormitorio: 1,
  lavadero: 1,
  terraza: 0,
  entrada: 0,
};

/** Máximo por tipo (contadores). */
export const MAX_PER_ROOM = 6;

export type Extra = 'perro' | 'gato' | 'plantas' | 'coche';

export const EXTRAS: {
  value: Extra;
  label: string;
  icon: string;
  adds: string;
  /** Habitación propia (con su nombre) o null: van a una de las elegidas. */
  room: string | null;
  tasks: TaskTemplate[];
}[] = [
  {
    value: 'perro',
    label: 'Perro',
    icon: '🐕',
    adds: 'Paseos, cepillar, pienso y agua',
    room: 'Mascotas',
    tasks: [
      { title: 'Pasear al perro', frequencyDays: 1, intensity: 1 },
      { title: 'Poner pienso y agua', frequencyDays: 1, intensity: 1 },
      { title: 'Cepillar al perro', frequencyDays: 7, intensity: 1 },
    ],
  },
  {
    value: 'gato',
    label: 'Gato',
    icon: '🐈',
    adds: 'Arenero, pienso y agua',
    room: 'Mascotas',
    tasks: [
      { title: 'Limpiar el arenero', frequencyDays: 2, intensity: 1 },
      { title: 'Poner pienso y agua', frequencyDays: 1, intensity: 1 },
    ],
  },
  {
    value: 'plantas',
    label: 'Plantas',
    icon: '🪴',
    adds: 'Regar y abonar',
    room: null,
    tasks: [
      { title: 'Regar las plantas', frequencyDays: 4, intensity: 1 },
      { title: 'Abonar las plantas', frequencyDays: 30, intensity: 1 },
    ],
  },
  {
    value: 'coche',
    label: 'Coche',
    icon: '🚗',
    adds: 'Lavar y revisar',
    room: 'Coche',
    tasks: [
      { title: 'Lavar el coche', frequencyDays: 30, intensity: 2 },
      { title: 'Revisar ruedas y aceite', frequencyDays: 60, intensity: 1 },
    ],
  },
];

export type PlannedRoom = { type: RoomType; name: string; tasks: TaskTemplate[] };

/** Con 3 o más personas, cocina y baño se ensucian antes: frecuencias × 0,75. */
const CROWD_TYPES: RoomType[] = ['cocina', 'bano'];

function peopleOf(kind: HouseholdKind): number {
  return HOUSEHOLD_KINDS.find((k) => k.value === kind)?.people ?? 1;
}

/**
 * Habitaciones y tareas que se crearán: cada tipo tantas veces como diga el contador («Baño 1»,
 * «Baño 2»), las mascotas y el coche en su habitación y las plantas en la terraza, o si no la hay
 * en el salón (o la primera). Frecuencias ya ajustadas a la exigencia y a cuántos sois.
 */
export function planRooms(
  counts: RoomCounts,
  extras: Extra[],
  strictness: Strictness,
  kind: HouseholdKind,
): PlannedRoom[] {
  const crowd = peopleOf(kind) >= 3;
  const adjust = (type: RoomType, t: TaskTemplate): TaskTemplate => {
    const base = crowd && CROWD_TYPES.includes(type) ? t.frequencyDays * 0.75 : t.frequencyDays;
    return { ...t, frequencyDays: suggestedFrequency(base, strictness) };
  };
  const rooms: PlannedRoom[] = [];
  for (const [type, n] of Object.entries(counts) as [RoomType, number][]) {
    const tpl = roomTemplate(type);
    for (let i = 1; i <= n; i++) {
      rooms.push({
        type,
        name: n > 1 ? `${tpl.name} ${i}` : tpl.name,
        tasks: tpl.tasks.map((t) => adjust(type, t)),
      });
    }
  }
  for (const e of EXTRAS.filter((x) => extras.includes(x.value))) {
    let target = e.room ? rooms.find((r) => r.name === e.room) : undefined;
    if (e.room && !target) {
      target = { type: 'otra', name: e.room, tasks: [] };
      rooms.push(target);
    }
    if (!target) {
      target =
        rooms.find((r) => r.type === 'terraza') ??
        rooms.find((r) => r.type === 'salon') ??
        rooms[0];
    }
    if (!target) {
      target = { type: 'otra', name: 'Casa', tasks: [] };
      rooms.push(target);
    }
    for (const t of e.tasks) {
      if (!target.tasks.some((x) => x.title === t.title)) target.tasks.push(adjust('otra', t));
    }
  }
  return rooms;
}

export type PlanPreview = { tasks: number; perDay: number; perPerson: number; people: number };

/** Lo que saldrá: tareas y minutos al día (minutos típicos ÷ frecuencia), en total y por persona. */
export function planPreview(rooms: PlannedRoom[], kind: HouseholdKind): PlanPreview {
  let tasks = 0;
  let perDay = 0;
  for (const r of rooms) {
    for (const t of r.tasks) {
      tasks++;
      perDay += typicalMinutes(t.title, t.intensity) / t.frequencyDays;
    }
  }
  const people = peopleOf(kind);
  const total = Math.round(perDay);
  return { tasks, perDay: total, perPerson: Math.round(total / people), people };
}
