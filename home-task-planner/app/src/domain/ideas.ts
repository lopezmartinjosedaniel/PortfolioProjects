import { fold } from './quickAdd';
import type { Intensity, RoomType } from './templates';

/**
 * «Ideas para tu casa» (0.105, lienzo de UX 46.1: TR1 A, TR2 C, TR3 A, TR4 A, TR5 A): tareas y
 * mejoras que el hogar aún no tiene, según sus habitaciones, aparatos y la temporada. Nunca se
 * añade nada solo: cada idea dice por qué se sugiere y se descarta con un toque.
 */
export type IdeaKind = 'tarea' | 'mejora';

export type IdeaContext = {
  roomTypes: ReadonlySet<string>;
  applianceKinds: ReadonlySet<string>;
  /** Títulos de las tareas del hogar (para no sugerir lo que ya hay). */
  taskTitles: readonly string[];
  /** Mes, de 1 a 12. */
  month: number;
};

export type Idea = {
  id: string;
  kind: IdeaKind;
  title: string;
  /** Habitación donde va; null = toda la casa. */
  room: RoomType | null;
  frequencyDays: number;
  intensity: Intensity;
  minutes: number;
  why: string;
  /** Si alguna tarea del hogar ya lo cubre (título sin tildes ni mayúsculas). */
  covered: RegExp;
  applies?: (c: IdeaContext) => boolean;
};

const has = (type: string) => (c: IdeaContext) => c.roomTypes.has(type);
const months =
  (...m: number[]) =>
  (c: IdeaContext) =>
    m.includes(c.month);

export const IDEAS: Idea[] = [
  // Tareas
  {
    id: 'microondas',
    kind: 'tarea',
    title: 'Limpiar el microondas',
    room: 'cocina',
    frequencyDays: 7,
    intensity: 1,
    minutes: 5,
    why: 'Si se limpia cada semana, basta un paño húmedo.',
    covered: /microondas/,
    applies: has('cocina'),
  },
  {
    id: 'estropajo',
    kind: 'tarea',
    title: 'Cambiar el estropajo',
    room: 'cocina',
    frequencyDays: 7,
    intensity: 1,
    minutes: 1,
    why: 'Acumula bacterias aunque se lave: mejor uno nuevo cada semana.',
    covered: /estropajo|esponja/,
    applies: has('cocina'),
  },
  {
    id: 'fregadero',
    kind: 'tarea',
    title: 'Limpiar el fregadero',
    room: 'cocina',
    frequencyDays: 7,
    intensity: 1,
    minutes: 5,
    why: 'El desagüe y el grifo cogen olor si se dejan.',
    covered: /fregadero/,
    applies: has('cocina'),
  },
  {
    id: 'fuegos',
    kind: 'tarea',
    title: 'Limpiar los fuegos o la vitro',
    room: 'cocina',
    frequencyDays: 3,
    intensity: 1,
    minutes: 5,
    why: 'Lo que salpica se quita mejor recién hecho.',
    covered: /fuego|vitro|placa|hornillo/,
    applies: has('cocina'),
  },
  {
    id: 'caducidades',
    kind: 'tarea',
    title: 'Revisar caducidades de la nevera',
    room: 'cocina',
    frequencyDays: 7,
    intensity: 1,
    minutes: 5,
    why: 'Se tira menos comida y la nevera huele mejor.',
    covered: /caducid/,
    applies: has('cocina'),
  },
  {
    id: 'trapos',
    kind: 'tarea',
    title: 'Lavar los trapos de cocina',
    room: 'cocina',
    frequencyDays: 3,
    intensity: 1,
    minutes: 2,
    why: 'Un trapo húmedo varios días acumula gérmenes.',
    covered: /trapo|pano/,
    applies: has('cocina'),
  },
  {
    id: 'vaciarLavavajillas',
    kind: 'tarea',
    title: 'Vaciar el lavavajillas',
    room: 'cocina',
    frequencyDays: 1,
    intensity: 1,
    minutes: 5,
    why: 'Tenéis lavavajillas: vaciarlo a tiempo evita platos en el fregadero.',
    covered: /vaciar (el )?lavavajillas/,
    applies: (c) => c.applianceKinds.has('lavavajillas'),
  },
  {
    id: 'vater',
    kind: 'tarea',
    title: 'Limpiar el váter',
    room: 'bano',
    frequencyDays: 3,
    intensity: 1,
    minutes: 5,
    why: 'Más a menudo que el resto del baño, y es rápido.',
    covered: /vater|inodoro|wc/,
    applies: has('bano'),
  },
  {
    id: 'reponer',
    kind: 'tarea',
    title: 'Reponer papel y jabón',
    room: 'bano',
    frequencyDays: 7,
    intensity: 1,
    minutes: 2,
    why: 'Para que no se acabe justo cuando hace falta.',
    covered: /papel|jabon|reponer/,
    applies: has('bano'),
  },
  {
    id: 'ducha',
    kind: 'tarea',
    title: 'Limpiar la ducha o la bañera',
    room: 'bano',
    frequencyDays: 7,
    intensity: 2,
    minutes: 10,
    why: 'Evita la cal y el moho en las juntas.',
    covered: /ducha|banera|mampara/,
    applies: has('bano'),
  },
  {
    id: 'sofa',
    kind: 'tarea',
    title: 'Aspirar el sofá',
    room: 'salon',
    frequencyDays: 14,
    intensity: 1,
    minutes: 10,
    why: 'Migas, pelo y polvo se acumulan entre los cojines.',
    covered: /sofa/,
    applies: has('salon'),
  },
  {
    id: 'cristales',
    kind: 'tarea',
    title: 'Limpiar los cristales',
    room: null,
    frequencyDays: 30,
    intensity: 2,
    minutes: 30,
    why: 'Entra más luz; una vez al mes suele bastar.',
    covered: /cristal|ventana/,
  },
  {
    id: 'papeleras',
    kind: 'tarea',
    title: 'Vaciar las papeleras',
    room: null,
    frequencyDays: 7,
    intensity: 1,
    minutes: 5,
    why: 'Las del baño y los dormitorios se olvidan.',
    covered: /papelera/,
  },
  {
    id: 'pomos',
    kind: 'tarea',
    title: 'Limpiar pomos e interruptores',
    room: null,
    frequencyDays: 14,
    intensity: 1,
    minutes: 10,
    why: 'Es lo que más se toca de la casa.',
    covered: /pomo|interruptor|manilla/,
  },
  {
    id: 'arena',
    kind: 'tarea',
    title: 'Cambiar toda la arena del arenero',
    room: null,
    frequencyDays: 14,
    intensity: 1,
    minutes: 10,
    why: 'Además de limpiarlo, cambiar toda la arena cada dos semanas.',
    covered: /toda la arena|arenero entero/,
    applies: (c) => c.taskTitles.some((t) => /arenero/.test(fold(t))),
  },
  // Mejoras
  {
    id: 'humo',
    kind: 'mejora',
    title: 'Probar los detectores de humo',
    room: null,
    frequencyDays: 30,
    intensity: 1,
    minutes: 2,
    why: 'Los servicios de bomberos recomiendan probarlos una vez al mes.',
    covered: /detector|humo/,
    applies: (c) => !c.applianceKinds.has('humo'),
  },
  {
    id: 'ventilar',
    kind: 'mejora',
    title: 'Ventilar la casa',
    room: null,
    frequencyDays: 1,
    intensity: 1,
    minutes: 10,
    why: 'Diez minutos al día bajan la humedad y el moho.',
    covered: /ventilar/,
  },
  {
    id: 'reciclaje',
    kind: 'mejora',
    title: 'Sacar el reciclaje',
    room: null,
    frequencyDays: 7,
    intensity: 1,
    minutes: 5,
    why: 'Envases, papel y vidrio, cada uno en su contenedor.',
    covered: /recicla|envase|vidrio/,
  },
  {
    id: 'compra',
    kind: 'mejora',
    title: 'Hacer la lista de la compra',
    room: null,
    frequencyDays: 7,
    intensity: 1,
    minutes: 10,
    why: 'Una vez a la semana: menos viajes y menos olvidos.',
    covered: /lista de la compra|hacer la compra/,
  },
  {
    id: 'recibos',
    kind: 'mejora',
    title: 'Revisar recibos y facturas',
    room: null,
    frequencyDays: 30,
    intensity: 1,
    minutes: 15,
    why: 'Para ver a tiempo un cobro raro o un contrato que conviene cambiar.',
    covered: /recibo|factura/,
  },
  {
    id: 'edredon',
    kind: 'mejora',
    title: 'Cambiar el edredón de temporada',
    room: 'dormitorio',
    frequencyDays: 180,
    intensity: 2,
    minutes: 20,
    why: 'Ahora que cambia la temperatura.',
    covered: /edredon|nordico/,
    applies: (c) => c.roomTypes.has('dormitorio') && months(3, 4, 5, 9, 10, 11)(c),
  },
  {
    id: 'radiadores',
    kind: 'mejora',
    title: 'Purgar los radiadores',
    room: null,
    frequencyDays: 365,
    intensity: 1,
    minutes: 20,
    why: 'Antes del invierno, para que calienten bien.',
    covered: /radiador/,
    applies: months(9, 10, 11),
  },
];

export const IDEA_IDS = IDEAS.map((i) => i.id);

/** Ideas que encajan con el hogar y que ninguna tarea cubre ya, en el orden del catálogo. */
export function ideasFor(c: IdeaContext): Idea[] {
  const titles = c.taskTitles.map(fold);
  return IDEAS.filter((i) => (i.applies?.(c) ?? true) && !titles.some((t) => i.covered.test(t)));
}

/** Ajustes locales: ideas descartadas (TR4 A) y vistas (para el aviso «nuevas», TR1 A). */
export const IDEAS_DISMISSED_KEY = 'ui.ideasDismissed';
export const IDEAS_SEEN_KEY = 'ui.ideasSeen';

export function parseIds(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function withId(raw: string | null | undefined, id: string): string {
  const ids = parseIds(raw);
  return JSON.stringify(ids.includes(id) ? ids : [...ids, id]);
}

export function withoutId(raw: string | null | undefined, id: string): string {
  return JSON.stringify(parseIds(raw).filter((x) => x !== id));
}

/** Cuántas ideas disponibles y sin descartar no se han visto todavía. */
export function newIdeas(available: Idea[], dismissed: string[], seen: string[]): number {
  return available.filter((i) => !dismissed.includes(i.id) && !seen.includes(i.id)).length;
}
