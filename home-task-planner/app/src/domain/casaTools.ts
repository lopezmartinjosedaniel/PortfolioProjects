/**
 * Herramientas de la casa (0.103, VC1–VC4; 0.106, lienzo de UX 51.2, MV1–MV6): en Casa, bajo
 * «Toda la casa», solo las que son de la casa (A fondo, Mantenimiento e Ideas para tu casa), en
 * filas de lista (MV5 B). Visitas está en Calendario (MV1), Gastos y Bajar el ritmo en Hogar
 * (MV2, MV3) y las guías en cada tarea, Ayuda y el buscador (MV4). Lo que tiene algo pendiente
 * pasa delante y lleva un aviso corto; sin nada pendiente no hay avisos.
 */
export type CasaToolId = 'a-fondo' | 'mantenimiento' | 'ideas';

export type CasaTool = {
  id: CasaToolId;
  label: string;
  icon: string;
  route: string;
  /** Por qué conviene entrar ahora («2 garantías»); null si no hay nada pendiente. */
  badge: string | null;
  /** Para qué sirve: se ve a la derecha si no hay aviso y lo lee el lector de pantalla. */
  hint: string;
};

export const CASA_TOOLS: Omit<CasaTool, 'badge'>[] = [
  {
    id: 'a-fondo',
    label: 'A fondo',
    icon: 'brush-outline',
    route: '/a-fondo',
    hint: 'Limpieza de temporada',
  },
  {
    id: 'mantenimiento',
    label: 'Mantenimiento',
    icon: 'construct-outline',
    route: '/mantenimiento',
    hint: 'Revisiones y garantías',
  },
  // Ideas para tu casa (0.105, lienzo 46.1, TR1 A): aviso solo con ideas nuevas.
  {
    id: 'ideas',
    label: 'Ideas para tu casa',
    icon: 'bulb-outline',
    route: '/ideas',
    hint: 'Tareas que os sirvan',
  },
];

/**
 * Dónde están ahora las herramientas que salieron de Casa (0.106, MV6 A): el aviso de una vez en
 * Casa, las preguntas frecuentes y el tutorial usan este texto.
 */
export const MOVED_TOOLS_NOTICE =
  'Visitas está en Calendario («¿Viene alguien?»); Gastos y Bajar el ritmo, en Hogar; las guías, en cada tarea y en Ayuda.';

export type CasaToolSignals = {
  /** Garantías que acaban en el próximo mes (sin marcar como vistas). */
  warranties: number;
  /** Plan de limpieza a fondo en curso: hechas y total. */
  deep: { done: number; total: number } | null;
  /** Temporada en que se propone la limpieza a fondo («de primavera»), o null. */
  deepSeason: string | null;
  /** Ideas para tu casa sin ver (TR1 A). */
  ideas?: number;
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function casaTools(s: CasaToolSignals): CasaTool[] {
  const badge = (id: CasaToolId): string | null => {
    switch (id) {
      case 'mantenimiento':
        return s.warranties > 0 ? plural(s.warranties, 'garantía', 'garantías') : null;
      case 'a-fondo':
        if (s.deep) return `${s.deep.done} de ${s.deep.total}`;
        return s.deepSeason ? s.deepSeason.replace(/^de /, '') : null;
      case 'ideas':
        return s.ideas ? plural(s.ideas, 'nueva', 'nuevas') : null;
    }
  };
  const list = CASA_TOOLS.map((t) => ({ ...t, badge: badge(t.id) }));
  // Orden estable: primero lo que tiene aviso, cada grupo en el orden fijo.
  return [...list.filter((t) => t.badge), ...list.filter((t) => !t.badge)];
}
