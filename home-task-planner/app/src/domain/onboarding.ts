import { suggestedFrequency, type Strictness } from './suggestions';
import { roomTemplate, type RoomType, type TaskTemplate } from './templates';
import { APPLIANCE_CATALOG } from './appliances';
import { typicalMinutes } from './typicalMinutes';

/**
 * Bienvenida en 4 pasos (0.69, aprobada en el lienzo, tablero 21): quién vive, habitaciones con
 * número, extras y exigencia, con una vista previa del plan antes de crear.
 *
 * Desde la 0.101 (lienzo 36, SB2): cuántas personas sois con un contador, cómo vivís como dato
 * opcional sin nada marcado y las mascotas en el mismo paso.
 */
export type HouseholdKind = 'solo' | 'pareja' | 'familia' | 'piso' | 'otra';

/** Cómo vivís (opcional): al elegir «Solo yo» o «Pareja» se ajusta el número de personas. */
export const HOUSEHOLD_KINDS: { value: HouseholdKind; label: string; people?: number }[] = [
  { value: 'solo', label: 'Solo yo', people: 1 },
  { value: 'pareja', label: 'Pareja', people: 2 },
  { value: 'familia', label: 'Familia' },
  { value: 'piso', label: 'Piso compartido' },
  { value: 'otra', label: 'Otra convivencia' },
];

export const MIN_PEOPLE = 1;
export const MAX_PEOPLE = 8;
export const DEFAULT_PEOPLE = 2;

export function clampPeople(n: number): number {
  return Math.max(MIN_PEOPLE, Math.min(MAX_PEOPLE, Math.round(n)));
}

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

export type Extra = 'perro' | 'gato' | 'mascota' | 'plantas' | 'coche';

/** Mascotas: van en el paso de quién vive en casa (0.101); el resto, en «¿Algo más que cuidar?». */
export const PETS: Extra[] = ['perro', 'gato', 'mascota'];

export const EXTRAS: {
  value: Extra;
  label: string;
  /** Icono de línea de la app (Ionicons), no emoji (0.108, tablero 54, RV4 A). */
  icon: string;
  adds: string;
  /** Habitación propia (con su nombre) o null: van a una de las elegidas. */
  room: string | null;
  tasks: TaskTemplate[];
}[] = [
  {
    value: 'perro',
    label: 'Perro',
    icon: 'paw-outline',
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
    icon: 'paw-outline',
    adds: 'Arenero, pienso y agua',
    room: 'Mascotas',
    tasks: [
      { title: 'Limpiar el arenero', frequencyDays: 2, intensity: 1 },
      { title: 'Poner pienso y agua', frequencyDays: 1, intensity: 1 },
    ],
  },
  {
    value: 'mascota',
    label: 'Otra mascota',
    icon: 'paw-outline',
    adds: 'Comida y agua, y limpiar su espacio',
    room: 'Mascotas',
    tasks: [
      { title: 'Poner comida y agua', frequencyDays: 1, intensity: 1 },
      { title: 'Limpiar su espacio', frequencyDays: 7, intensity: 1 },
    ],
  },
  {
    value: 'plantas',
    label: 'Plantas',
    icon: 'leaf-outline',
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
    icon: 'car-outline',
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

/**
 * Habitaciones y tareas que se crearán: cada tipo tantas veces como diga el contador («Baño 1»,
 * «Baño 2»), las mascotas y el coche en su habitación y las plantas en la terraza, o si no la hay
 * en el salón (o la primera). Frecuencias ya ajustadas a la exigencia y a cuántos sois.
 */
export function planRooms(
  counts: RoomCounts,
  extras: Extra[],
  strictness: Strictness,
  people: number,
  custom: readonly string[] = [],
): PlannedRoom[] {
  const crowd = people >= 3;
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
  // Habitaciones propias (0.109, tablero 55, PA1 A): con sus dos tareas básicas.
  for (const name of custom) {
    rooms.push({ type: 'otra', name, tasks: CUSTOM_ROOM_TASKS.map((t) => adjust('otra', t)) });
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

/** Tareas con las que empieza una habitación propia del alta (se quitan o cambian en el paso 5). */
export const CUSTOM_ROOM_TASKS: TaskTemplate[] = [
  { title: 'Quitar el polvo', frequencyDays: 7, intensity: 1 },
  { title: 'Aspirar', frequencyDays: 7, intensity: 2 },
];

/** Máximo de habitaciones propias en el alta. */
export const MAX_CUSTOM_ROOMS = 6;

/**
 * Nombre de una habitación propia listo para añadir, o null si está vacío o repite el de otra
 * habitación del plan (sin distinguir mayúsculas ni espacios de más).
 */
export function customRoomName(raw: string, taken: readonly string[]): string | null {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (!name) return null;
  const key = name.toLocaleLowerCase('es');
  return taken.some((t) => t.trim().toLocaleLowerCase('es') === key) ? null : name;
}

export type PlanPreview = { tasks: number; perDay: number; perPerson: number; people: number };

/** Lo que saldrá: tareas y minutos al día (minutos típicos ÷ frecuencia), en total y por persona. */
export function planPreview(rooms: PlannedRoom[], peopleCount: number): PlanPreview {
  let tasks = 0;
  let perDay = 0;
  for (const r of rooms) {
    for (const t of r.tasks) {
      tasks++;
      perDay += typicalMinutes(t.title, t.intensity) / t.frequencyDays;
    }
  }
  const people = clampPeople(peopleCount);
  const total = Math.round(perDay);
  return { tasks, perDay: total, perPerson: Math.round(total / people), people };
}

/**
 * Alta en 5 pasos (0.105, lienzo de UX 46.2): personas con nombre opcional (AL1 C), aparatos
 * (AL2 A) y la lista de tareas con interruptores (AL3 A).
 */

/** Aparatos que se pueden marcar en el alta (todos menos «Otro aparato»). */
export const ONBOARDING_APPLIANCES = APPLIANCE_CATALOG.filter((k) => k.id !== 'otro');

/** Clave de una tarea del plan, para apagarla en «Vuestras tareas». */
export const taskKey = (room: string, title: string) => `${room}|${title}`;

/** El plan sin las tareas apagadas (las habitaciones se quedan aunque se queden vacías). */
export function withoutOff(plan: PlannedRoom[], off: ReadonlySet<string>): PlannedRoom[] {
  return plan.map((r) => ({
    ...r,
    tasks: r.tasks.filter((t) => !off.has(taskKey(r.name, t.title))),
  }));
}

/** Tareas de mantenimiento de los aparatos marcados, como plantillas (para la vista previa). */
export function applianceTemplates(kinds: readonly string[]): TaskTemplate[] {
  return ONBOARDING_APPLIANCES.filter((k) => kinds.includes(k.id)).flatMap((k) =>
    k.tasks.map((t) => ({ title: t.title, frequencyDays: t.frequencyDays, intensity: 1 as const })),
  );
}

/** Nombres de las demás personas: sin vacíos, sin repetir y sin el tuyo. */
export function otherNames(names: readonly string[], myName: string): string[] {
  const me = myName.trim().toLowerCase();
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of names) {
    const n = raw.trim();
    const key = n.toLowerCase();
    if (!n || key === me || seen.has(key)) continue;
    seen.add(key);
    out.push(n);
  }
  return out;
}
