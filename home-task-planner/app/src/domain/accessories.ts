/**
 * El armario de Hogarín (0.107, lienzo de UX 52.1, GM2 A): seis accesorios que se desbloquean con
 * logros del hogar (nunca se compran). Cada móvil elige uno; se ve en la app y en los widgets.
 * Se dibujan como los disfraces (planos, con el contorno oscuro de Hogarín) en su lienzo de
 * 200 × 200. Un disfraz de fiesta manda sobre el accesorio ese día.
 */
export type Accessory = 'bufanda' | 'gafas' | 'pajarita' | 'maceta' | 'chef' | 'corona';

export const ACCESSORY_KEY = 'hogarin.accesorio';

export type AccessoryDef = {
  id: Accessory;
  label: string;
  /** Nivel de logro que lo desbloquea («aldia:7»). */
  unlock: string;
  /** Va encima del tejado o de la chimenea: necesita el lienzo alto, como los disfraces. */
  tall: boolean;
  /** Dónde se apoya (para moverse con la cara, como los disfraces). */
  anchor: 'roof' | 'chimney' | 'eaves';
  over: string;
};

const line = (d: string, w: number, color: string) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

export const ACCESSORIES: AccessoryDef[] = [
  {
    id: 'bufanda',
    label: 'Bufanda',
    unlock: 'aldia:7',
    tall: false,
    anchor: 'eaves',
    over:
      '<path d="M26 154 Q100 170 174 154 L174 174 Q100 190 26 174 Z" fill="#D7263D"/>' +
      '<path d="M130 166 L150 166 L156 204 L134 204 Z" fill="#D7263D"/>' +
      line('M60 160 L60 178 M92 164 L92 182 M124 164 L124 182 M156 160 L156 176', 5, '#F2B632') +
      line('M136 188 L154 188', 5, '#F2B632'),
  },
  {
    id: 'gafas',
    label: 'Gafas',
    unlock: 'tareas:50',
    tall: false,
    anchor: 'eaves',
    // Solo la montura: los ojos se ven siempre.
    over:
      line('M40 106 A28 28 0 1 0 96 106 A28 28 0 1 0 40 106 Z', 7, '#8A5CC2') +
      line('M104 106 A28 28 0 1 0 160 106 A28 28 0 1 0 104 106 Z', 7, '#8A5CC2') +
      line('M96 102 Q100 96 104 102', 6, '#8A5CC2') +
      line('M40 100 L28 94 M160 100 L172 94', 6, '#8A5CC2'),
  },
  {
    id: 'pajarita',
    label: 'Pajarita',
    unlock: 'semanas:1',
    tall: false,
    anchor: 'eaves',
    over:
      '<path d="M100 170 L70 156 L70 184 Z" fill="#3F8FD8"/>' +
      '<path d="M100 170 L130 156 L130 184 Z" fill="#3F8FD8"/>' +
      '<rect x="90" y="161" width="20" height="18" rx="6" fill="#5AA9E6"/>',
  },
  {
    id: 'maceta',
    label: 'Maceta',
    unlock: 'horas:10',
    tall: true,
    anchor: 'chimney',
    over:
      line('M143 6 Q143 -10 143 -22', 5, '#2E9E5B') +
      '<path d="M143 -6 Q126 -12 124 -26 Q140 -24 143 -6 Z" fill="#3BAE7C"/>' +
      '<path d="M143 -12 Q160 -18 162 -32 Q146 -30 143 -12 Z" fill="#3BAE7C"/>' +
      '<circle cx="143" cy="-28" r="8" fill="#F27E6B"/><circle cx="143" cy="-28" r="3" fill="#F2B632"/>' +
      '<path d="M128 4 L158 4 L154 26 L132 26 Z" fill="#C2703D"/>' +
      '<rect x="125" y="0" width="36" height="9" rx="3" fill="#D98850"/>',
  },
  {
    id: 'chef',
    label: 'Gorro de chef',
    unlock: 'tareas:200',
    tall: true,
    anchor: 'roof',
    over:
      '<circle cx="84" cy="-6" r="14" fill="#FFFFFF"/><circle cx="116" cy="-6" r="14" fill="#FFFFFF"/>' +
      '<circle cx="100" cy="-14" r="17" fill="#FFFFFF"/>' +
      '<rect x="76" y="-2" width="48" height="26" rx="5" fill="#FFFFFF"/>' +
      line('M78 14 L122 14', 3, '#D9D4C8'),
  },
  {
    id: 'corona',
    label: 'Corona',
    unlock: 'aldia:30',
    tall: true,
    anchor: 'roof',
    over:
      '<path d="M70 26 L74 -8 L88 8 L100 -16 L112 8 L126 -8 L130 26 Z" fill="#F2B632"/>' +
      '<circle cx="100" cy="12" r="5" fill="#D7263D"/><circle cx="84" cy="16" r="4" fill="#3F8FD8"/><circle cx="116" cy="16" r="4" fill="#3BAE7C"/>',
  },
];

export function parseAccessory(raw: string | null | undefined): Accessory | null {
  return ACCESSORIES.find((a) => a.id === raw)?.id ?? null;
}

export function accessoryDef(id: Accessory): AccessoryDef {
  return ACCESSORIES.find((a) => a.id === id)!;
}

/** El accesorio que se lleva: el elegido, si sigue desbloqueado. */
export function wornAccessory(chosen: Accessory | null, unlocked: string[]): Accessory | null {
  if (!chosen) return null;
  return unlocked.includes(accessoryDef(chosen).unlock) ? chosen : null;
}
