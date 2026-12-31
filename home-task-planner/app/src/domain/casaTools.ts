/**
 * Herramientas de Casa a la vista (0.103, VC1–VC4): una fila con icono y nombre bajo «Toda la
 * casa». El orden es fijo para que se aprenda; lo que tiene algo pendiente pasa delante y lleva
 * un aviso corto. Sin nada pendiente no hay avisos.
 */
export type CasaToolId =
  'visitas' | 'a-fondo' | 'mantenimiento' | 'gastos' | 'ritmo' | 'guias' | 'ideas';

export type CasaTool = {
  id: CasaToolId;
  label: string;
  icon: string;
  route: string;
  /** Por qué conviene entrar ahora («2 sin coste»); null si no hay nada pendiente. */
  badge: string | null;
  /** Lo que lee el lector de pantalla además del nombre. */
  hint: string;
};

export const CASA_TOOLS: Omit<CasaTool, 'badge'>[] = [
  {
    id: 'visitas',
    label: 'Visitas',
    icon: 'people-outline',
    route: '/visitas',
    hint: 'Prepara la casa para una fecha',
  },
  {
    id: 'a-fondo',
    label: 'A fondo',
    icon: 'brush-outline',
    route: '/a-fondo',
    hint: 'Limpieza a fondo de temporada, por partes',
  },
  {
    id: 'mantenimiento',
    label: 'Mantenimiento',
    icon: 'construct-outline',
    route: '/mantenimiento',
    hint: 'Revisiones de aparatos y garantías',
  },
  {
    id: 'gastos',
    label: 'Gastos',
    icon: 'wallet-outline',
    route: '/gastos',
    hint: 'Quién pagó y cómo va el mes',
  },
  {
    id: 'ritmo',
    label: 'Bajar el ritmo',
    icon: 'trending-down-outline',
    route: '/ritmo',
    hint: 'Menos tareas durante una temporada',
  },
  // Ideas para tu casa (0.105, lienzo 46.1, TR1 A): aviso solo con ideas nuevas.
  {
    id: 'ideas',
    label: 'Ideas para tu casa',
    icon: 'bulb-outline',
    route: '/ideas',
    hint: 'Tareas y mejoras que podríais añadir, si os sirven',
  },
  // Guías de tareas (0.105, lienzo 45.2, TG6 C): también desde Ayuda.
  {
    id: 'guias',
    label: 'Cómo se hace',
    icon: 'help-buoy-outline',
    route: '/guias',
    hint: 'Guías cortas de cada tarea, con pasos y vídeo',
  },
];

export type CasaToolSignals = {
  /** Compras recientes sin coste apuntado. */
  missingCosts: number;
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
      case 'gastos':
        return s.missingCosts > 0 ? plural(s.missingCosts, 'sin coste', 'sin coste') : null;
      case 'mantenimiento':
        return s.warranties > 0 ? plural(s.warranties, 'garantía', 'garantías') : null;
      case 'a-fondo':
        if (s.deep) return `${s.deep.done} de ${s.deep.total}`;
        return s.deepSeason ? s.deepSeason.replace(/^de /, '') : null;
      case 'ideas':
        return s.ideas ? plural(s.ideas, 'nueva', 'nuevas') : null;
      default:
        return null;
    }
  };
  const list = CASA_TOOLS.map((t) => ({ ...t, badge: badge(t.id) }));
  // Orden estable: primero lo que tiene aviso, cada grupo en el orden fijo.
  return [...list.filter((t) => t.badge), ...list.filter((t) => !t.badge)];
}
