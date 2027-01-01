import { addDays, diffDays, type ISODate } from './dates';

/**
 * Mantenimiento (0.98, lienzo de UX 32, MA1 A y MA2 A): aparatos de la casa con sus revisiones.
 * Al añadir uno del catálogo se crean sus tareas con la frecuencia recomendada; son tareas
 * normales (salen en Hoy y entran en el reparto). La ficha (marca, modelo, garantía, nota) es
 * opcional; con garantía, se avisa un mes antes de que acabe.
 */

export type ApplianceTask = { title: string; frequencyDays: number; minutes: number };

export type ApplianceKind = {
  id: string;
  name: string;
  /** Icono de línea de la app (Ionicons), no emoji (0.108, tablero 54, RV4 A). */
  icon: string;
  /** Tipos de habitación donde suele estar, por orden. */
  rooms: string[];
  tasks: ApplianceTask[];
};

export const APPLIANCE_CATALOG: ApplianceKind[] = [
  {
    id: 'caldera',
    name: 'Caldera',
    icon: 'flame-outline',
    rooms: ['lavadero', 'cocina', 'terraza'],
    tasks: [
      { title: 'Revisión de la caldera', frequencyDays: 365, minutes: 60 },
      { title: 'Comprobar la presión de la caldera', frequencyDays: 30, minutes: 5 },
    ],
  },
  {
    id: 'aire',
    name: 'Aire acondicionado',
    icon: 'snow-outline',
    rooms: ['salon', 'dormitorio'],
    tasks: [
      { title: 'Limpiar los filtros del aire', frequencyDays: 30, minutes: 15 },
      { title: 'Revisión del aire acondicionado', frequencyDays: 365, minutes: 60 },
    ],
  },
  {
    id: 'lavavajillas',
    name: 'Lavavajillas',
    icon: 'restaurant-outline',
    rooms: ['cocina'],
    tasks: [
      { title: 'Limpiar el filtro del lavavajillas', frequencyDays: 30, minutes: 10 },
      { title: 'Lavavajillas en vacío con limpiador', frequencyDays: 60, minutes: 5 },
    ],
  },
  {
    id: 'lavadora',
    name: 'Lavadora',
    icon: 'shirt-outline',
    rooms: ['lavadero', 'cocina', 'bano'],
    tasks: [
      { title: 'Limpiar el filtro de la lavadora', frequencyDays: 30, minutes: 10 },
      { title: 'Lavadora en vacío en caliente', frequencyDays: 30, minutes: 5 },
      { title: 'Limpiar la goma y el cajetín', frequencyDays: 30, minutes: 10 },
    ],
  },
  {
    id: 'secadora',
    name: 'Secadora',
    icon: 'reload-circle-outline',
    rooms: ['lavadero', 'cocina', 'bano'],
    tasks: [
      { title: 'Limpiar el filtro de pelusa', frequencyDays: 7, minutes: 3 },
      { title: 'Limpiar el condensador de la secadora', frequencyDays: 30, minutes: 10 },
    ],
  },
  {
    id: 'nevera',
    name: 'Nevera',
    icon: 'cube-outline',
    rooms: ['cocina'],
    tasks: [
      { title: 'Limpiar la rejilla de detrás de la nevera', frequencyDays: 180, minutes: 20 },
      { title: 'Descongelar el congelador', frequencyDays: 180, minutes: 45 },
    ],
  },
  {
    id: 'campana',
    name: 'Campana',
    icon: 'cloud-outline',
    rooms: ['cocina'],
    tasks: [{ title: 'Limpiar los filtros de la campana', frequencyDays: 30, minutes: 15 }],
  },
  {
    id: 'horno',
    name: 'Horno',
    icon: 'pizza-outline',
    rooms: ['cocina'],
    tasks: [{ title: 'Limpiar el horno', frequencyDays: 30, minutes: 30 }],
  },
  {
    id: 'cafetera',
    name: 'Cafetera',
    icon: 'cafe-outline',
    rooms: ['cocina'],
    tasks: [{ title: 'Descalcificar la cafetera', frequencyDays: 30, minutes: 15 }],
  },
  {
    id: 'termo',
    name: 'Termo',
    icon: 'thermometer-outline',
    rooms: ['lavadero', 'bano', 'cocina'],
    tasks: [{ title: 'Revisar y purgar el termo', frequencyDays: 365, minutes: 20 }],
  },
  {
    id: 'purificador',
    name: 'Purificador de agua',
    icon: 'water-outline',
    rooms: ['cocina'],
    tasks: [{ title: 'Cambiar los filtros del purificador', frequencyDays: 180, minutes: 20 }],
  },
  {
    id: 'humo',
    name: 'Detectores de humo',
    icon: 'warning-outline',
    rooms: ['entrada', 'salon', 'cocina'],
    tasks: [
      { title: 'Probar los detectores de humo', frequencyDays: 30, minutes: 2 },
      { title: 'Cambiar las pilas de los detectores', frequencyDays: 365, minutes: 10 },
    ],
  },
  { id: 'otro', name: 'Otro aparato', icon: 'construct-outline', rooms: [], tasks: [] },
];

export const kindOf = (id: string): ApplianceKind =>
  APPLIANCE_CATALOG.find((k) => k.id === id) ?? APPLIANCE_CATALOG[APPLIANCE_CATALOG.length - 1];

/** La habitación donde suele estar, entre las de la casa; si no hay, la primera. */
export function defaultRoom(
  kind: ApplianceKind,
  rooms: { id: string; type: string }[],
): string | null {
  for (const type of kind.rooms) {
    const r = rooms.find((x) => x.type === type);
    if (r) return r.id;
  }
  return rooms[0]?.id ?? null;
}

/** Límites de la ficha (los mismos que el servidor). */
export const APPLIANCE_LIMITS = { name: 60, brand: 60, model: 60, note: 500 } as const;

/** Aviso de garantía: desde un mes antes hasta el día que acaba. */
export const WARRANTY_NOTICE_DAYS = 30;
export const WARRANTY_SEEN_KEY = 'garantia.vistas';

export type WarrantyAlert = { id: string; name: string; until: ISODate; days: number };

export function warrantyAlerts(
  list: { id: string; name: string; warrantyUntil: string | null }[],
  today: ISODate,
  seen: string[] = [],
): WarrantyAlert[] {
  return list
    .filter(
      (a) =>
        a.warrantyUntil &&
        a.warrantyUntil >= today &&
        a.warrantyUntil <= addDays(today, WARRANTY_NOTICE_DAYS) &&
        !seen.includes(`${a.id}:${a.warrantyUntil}`),
    )
    .map((a) => ({
      id: a.id,
      name: a.name,
      until: a.warrantyUntil as ISODate,
      days: diffDays(today, a.warrantyUntil as ISODate),
    }))
    .sort((a, b) => a.until.localeCompare(b.until));
}

/** «Garantía hasta el 3 de marzo de 2028» o «Garantía acabada». */
export function warrantyState(
  until: string | null,
  today: ISODate,
): 'none' | 'ok' | 'soon' | 'over' {
  if (!until) return 'none';
  if (until < today) return 'over';
  return until <= addDays(today, WARRANTY_NOTICE_DAYS) ? 'soon' : 'ok';
}

export function parseSeen(raw: string | null): string[] {
  try {
    const v: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(-200) : [];
  } catch {
    return [];
  }
}

/** Texto limpio y recortado, o null si queda vacío. */
export function cleanField(value: string | null | undefined, max: number): string | null {
  const v = (value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  return v ? v : null;
}
