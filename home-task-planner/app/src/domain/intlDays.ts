/**
 * Días internacionales (0.105, lienzo de UX 44.7). Una lista cerrada de 13 días de la ONU y sus
 * agencias ligados al hogar, los cuidados y las personas (ID1 A). Cada persona los enciende o
 * apaga uno a uno, y de entrada están apagados (ID1 C, ID3 A). Se tratan como el 8M (ID2 B): un
 * símbolo pequeño sobre la chimenea, sin ambiente; el icono, solo con el color de la fecha; en el
 * widget, el nombre (sin felicitar) y una línea de color. Si coinciden con una fiesta, gana la
 * fiesta (ID4 A).
 * Fuente de las fechas: https://www.un.org/en/observances/list-days-weeks (y la OIT para el 16 de
 * junio).
 */

export type IntlDayId =
  | 'water'
  | 'zeroWaste'
  | 'health'
  | 'families'
  | 'environment'
  | 'domesticWork'
  | 'peace'
  | 'food'
  | 'care'
  | 'endViolence'
  | 'disability'
  | 'volunteers'
  | 'humanRights';

export type IntlDay = {
  id: IntlDayId;
  /** Mes y día («MM-DD»). */
  md: string;
  label: string;
  /** Para la lista de Ajustes: «22 de marzo». */
  when: string;
  /** Qué lleva Hogarín. */
  symbolLabel: string;
  /** Color de la fecha: la línea del widget. */
  color: string;
  /** Degradado del fondo del icono (con el logo blanco encima). */
  background: [string, string];
};

export const INTL_DAYS: IntlDay[] = [
  {
    id: 'water',
    md: '03-22',
    label: 'Día Mundial del Agua',
    when: '22 de marzo',
    symbolLabel: 'gota de agua',
    color: '#3F8FD8',
    background: ['#4A9BE0', '#2A6FB0'],
  },
  {
    id: 'zeroWaste',
    md: '03-30',
    label: 'Día Internacional de Cero Desechos',
    when: '30 de marzo',
    symbolLabel: 'flechas de reciclaje',
    color: '#2E9E5B',
    background: ['#86CFA3', '#5DB582'],
  },
  {
    id: 'health',
    md: '04-07',
    label: 'Día Mundial de la Salud',
    when: '7 de abril',
    symbolLabel: 'corazón con latido',
    color: '#E8506E',
    background: ['#E9667F', '#C23A57'],
  },
  {
    id: 'families',
    md: '05-15',
    label: 'Día Internacional de las Familias',
    when: '15 de mayo',
    symbolLabel: 'corazones de familia',
    color: '#F28C0F',
    background: ['#F39A2E', '#C9690A'],
  },
  {
    id: 'environment',
    md: '06-05',
    label: 'Día Mundial del Medio Ambiente',
    when: '5 de junio',
    symbolLabel: 'hoja',
    color: '#2E9E5B',
    background: ['#8BD3A4', '#62B886'],
  },
  {
    id: 'domesticWork',
    md: '06-16',
    label: 'Día Internacional del Trabajo Doméstico',
    when: '16 de junio',
    symbolLabel: 'escoba',
    color: '#2BA3A0',
    background: ['#35AFAB', '#1E7F7C'],
  },
  {
    id: 'peace',
    md: '09-21',
    label: 'Día Internacional de la Paz',
    when: '21 de septiembre',
    symbolLabel: 'paloma',
    color: '#5AA9E6',
    background: ['#5FA8E0', '#3A7FBF'],
  },
  {
    id: 'food',
    md: '10-16',
    label: 'Día Mundial de la Alimentación',
    when: '16 de octubre',
    symbolLabel: 'espiga',
    color: '#E8A317',
    background: ['#F4D684', '#E9BF55'],
  },
  {
    id: 'care',
    md: '10-29',
    label: 'Día Internacional de los Cuidados y el Apoyo',
    when: '29 de octubre',
    symbolLabel: 'corazón en las manos',
    color: '#E57FA6',
    background: ['#E58AAE', '#C25B85'],
  },
  {
    id: 'endViolence',
    md: '11-25',
    label: 'Día Internacional de la Eliminación de la Violencia contra la Mujer',
    when: '25 de noviembre',
    symbolLabel: 'lazo naranja',
    color: '#F28C0F',
    background: ['#F8BE86', '#F0A05A'],
  },
  {
    id: 'disability',
    md: '12-03',
    label: 'Día Internacional de las Personas con Discapacidad',
    when: '3 de diciembre',
    symbolLabel: 'símbolo de accesibilidad',
    color: '#3F6FD8',
    background: ['#4F7FE0', '#2F55AE'],
  },
  {
    id: 'volunteers',
    md: '12-05',
    label: 'Día Internacional del Voluntariado',
    when: '5 de diciembre',
    symbolLabel: 'mano alzada',
    color: '#D9534F',
    background: ['#E0645F', '#B9403C'],
  },
  {
    id: 'humanRights',
    md: '12-10',
    label: 'Día de los Derechos Humanos',
    when: '10 de diciembre',
    symbolLabel: 'llama',
    color: '#1F7FC0',
    background: ['#7DBBE9', '#559CD3'],
  },
];

export const INTL_DAY_IDS: IntlDayId[] = INTL_DAYS.map((d) => d.id);

const r = (n: number) => Math.round(n * 10) / 10;
/** Centro del símbolo: sobre la chimenea (lienzo de 200). */
const CX = 143;
const CY = -10;

/**
 * Símbolos pequeños de cada día, sobre la chimenea. Formas planas y reconocibles, sin emblemas
 * protegidos (nada de cruz roja) ni símbolos religiosos.
 */
export const INTL_SYMBOLS: Record<IntlDayId, string> = {
  water: `<path d="M${CX} ${CY - 24} Q${CX + 17} ${CY - 2} ${CX + 17} ${CY + 8} A17 17 0 0 1 ${CX - 17} ${CY + 8} Q${CX - 17} ${CY - 2} ${CX} ${CY - 24} Z" fill="#5AA9E6"/><path d="M${CX - 8} ${CY + 8} Q${CX - 8} ${CY + 1} ${CX - 3} ${CY - 4}" stroke="#FFFFFF" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
  zeroWaste: [0, 120, 240]
    .map((a) => {
      // Tres flechas que se persiguen en un círculo (reciclaje): arco de 80° y punta al final.
      const pt = (deg: number, rad: number) => {
        const t = ((a + deg - 90) * Math.PI) / 180;
        return `${r(CX + rad * Math.cos(t))} ${r(CY + 2 + rad * Math.sin(t))}`;
      };
      return (
        `<path d="M${pt(14, 19)} A19 19 0 0 1 ${pt(84, 19)}" stroke="#1E7A45" stroke-width="5" fill="none" stroke-linecap="round"/>` +
        `<path d="M${pt(80, 27)} L${pt(106, 19)} L${pt(80, 11)} Z" fill="#1E7A45" stroke="#1E7A45" stroke-width="2" stroke-linejoin="round"/>`
      );
    })
    .join(''),
  health: `<path d="M${CX} ${CY + 18} C${CX - 30} ${CY + 2} ${CX - 18} ${CY - 22} ${CX} ${CY - 8} C${CX + 18} ${CY - 22} ${CX + 30} ${CY + 2} ${CX} ${CY + 18} Z" fill="#E8506E"/><path d="M${CX - 16} ${CY - 1} L${CX - 6} ${CY - 1} L${CX - 2} ${CY - 9} L${CX + 3} ${CY + 7} L${CX + 7} ${CY - 1} L${CX + 16} ${CY - 1}" stroke="#FFFFFF" stroke-width="3" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`,
  families: [
    [CX - 9, CY - 6, 12, '#F28C0F'],
    [CX + 10, CY - 2, 10, '#F7B733'],
    [CX + 1, CY + 9, 7, '#E8506E'],
  ]
    .map(([x, y, s, c]) => {
      const [X, Y, S] = [Number(x), Number(y), Number(s)];
      return `<path d="M${r(X)} ${r(Y + S * 0.9)} C${r(X - S * 1.6)} ${r(Y + S * 0.1)} ${r(X - S * 0.9)} ${r(Y - S * 1.1)} ${r(X)} ${r(Y - S * 0.3)} C${r(X + S * 0.9)} ${r(Y - S * 1.1)} ${r(X + S * 1.6)} ${r(Y + S * 0.1)} ${r(X)} ${r(Y + S * 0.9)} Z" fill="${c}"/>`;
    })
    .join(''),
  environment: `<path d="M${CX - 16} ${CY + 16} Q${CX - 20} ${CY - 18} ${CX + 18} ${CY - 22} Q${CX + 18} ${CY + 14} ${CX - 16} ${CY + 16} Z" fill="#23884D"/><path d="M${CX - 14} ${CY + 14} Q${CX} ${CY - 2} ${CX + 12} ${CY - 14}" stroke="#A8E0BC" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  domesticWork: `<path d="M${CX + 14} ${CY - 26} L${CX - 2} ${CY + 4}" stroke="#8A5A2B" stroke-width="5" stroke-linecap="round"/><path d="M${CX - 6} ${CY + 1} L${CX + 4} ${CY + 6} L${CX - 4} ${CY + 22} L${CX - 22} ${CY + 14} Z" fill="#F2B632"/><path d="M${CX - 10} ${CY + 9} L${CX - 16} ${CY + 17} M${CX - 4} ${CY + 11} L${CX - 9} ${CY + 20}" stroke="#C98F12" stroke-width="2.5" stroke-linecap="round"/>`,
  peace: `<path d="M${CX - 22} ${CY + 2} Q${CX - 8} ${CY - 4} ${CX - 2} ${CY - 18} Q${CX + 2} ${CY - 6} ${CX + 6} ${CY - 2} L${CX + 20} ${CY - 8} L${CX + 14} ${CY + 2} Q${CX + 6} ${CY + 14} ${CX - 10} ${CY + 12} L${CX - 18} ${CY + 18} L${CX - 14} ${CY + 8} Z" fill="#FFFFFF" stroke="#5AA9E6" stroke-width="2.5" stroke-linejoin="round"/><circle cx="${CX + 12}" cy="${CY - 5}" r="1.8" fill="#1C2321"/><path d="M${CX + 20} ${CY - 6} Q${CX + 26} ${CY - 2} ${CX + 24} ${CY + 4}" stroke="#3BAE7C" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  food:
    `<path d="M${CX} ${CY + 24} L${CX} ${CY - 22}" stroke="#9A6A08" stroke-width="3.5" stroke-linecap="round"/>` +
    [-16, -6, 4]
      .map(
        (y) =>
          `<ellipse cx="${CX - 7}" cy="${CY + y}" rx="7" ry="4.5" fill="#C98A0C" transform="rotate(-35 ${CX - 7} ${CY + y})"/><ellipse cx="${CX + 7}" cy="${CY + y}" rx="7" ry="4.5" fill="#C98A0C" transform="rotate(35 ${CX + 7} ${CY + y})"/>`,
      )
      .join('') +
    `<ellipse cx="${CX}" cy="${CY - 24}" rx="4.5" ry="7" fill="#C98A0C"/>`,
  care: `<path d="M${CX} ${CY + 6} C${CX - 22} ${CY - 6} ${CX - 12} ${CY - 26} ${CX} ${CY - 14} C${CX + 12} ${CY - 26} ${CX + 22} ${CY - 6} ${CX} ${CY + 6} Z" fill="#E8506E"/><path d="M${CX - 24} ${CY + 2} Q${CX - 22} ${CY + 18} ${CX} ${CY + 18} Q${CX + 22} ${CY + 18} ${CX + 24} ${CY + 2}" stroke="#F2C9A8" stroke-width="7" fill="none" stroke-linecap="round"/>`,
  endViolence:
    `<path d="M${CX - 12} ${CY + 24} L${CX} ${CY + 2} Q${CX + 9} ${CY - 12} ${CX + 7} ${CY - 20} Q${CX + 5} ${CY - 27} ${CX} ${CY - 27} Q${CX - 5} ${CY - 27} ${CX - 7} ${CY - 20} Q${CX - 9} ${CY - 12} ${CX} ${CY + 2}" stroke="#E2650A" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M${CX} ${CY + 2} L${CX + 12} ${CY + 24}" stroke="#E2650A" stroke-width="7" stroke-linecap="round"/>`,
  disability: `<circle cx="${CX}" cy="${CY}" r="22" fill="#23408F"/><circle cx="${CX}" cy="${CY - 12}" r="3.6" fill="#FFFFFF"/><path d="M${CX - 11} ${CY - 5} L${CX + 11} ${CY - 5} M${CX} ${CY - 5} L${CX} ${CY + 4} L${CX - 6} ${CY + 14} M${CX} ${CY + 4} L${CX + 6} ${CY + 14}" stroke="#FFFFFF" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  volunteers:
    `<rect x="${CX - 12}" y="${CY - 4}" width="24" height="24" rx="8" fill="#F2C9A8"/>` +
    [-9, -3, 3, 9]
      .map(
        (x, i) =>
          `<rect x="${CX + x - 2.6}" y="${CY - 20 + (i === 0 || i === 3 ? 5 : 0)}" width="5.2" height="20" rx="2.6" fill="#F2C9A8"/>`,
      )
      .join('') +
    `<rect x="${CX - 22}" y="${CY + 2}" width="14" height="5.2" rx="2.6" fill="#F2C9A8" transform="rotate(-40 ${CX - 12} ${CY + 4})"/>` +
    `<path d="M${CX} ${CY + 13} C${CX - 8} ${CY + 9} ${CX - 5} ${CY + 3} ${CX} ${CY + 6} C${CX + 5} ${CY + 3} ${CX + 8} ${CY + 9} ${CX} ${CY + 13} Z" fill="#D9534F"/>`,
  humanRights: `<path d="M${CX} ${CY + 22} Q${CX - 20} ${CY + 8} ${CX - 8} ${CY - 12} Q${CX - 4} ${CY - 2} ${CX} ${CY - 4} Q${CX - 4} ${CY - 18} ${CX + 6} ${CY - 26} Q${CX + 4} ${CY - 12} ${CX + 14} ${CY - 4} Q${CX + 20} ${CY + 12} ${CX} ${CY + 22} Z" fill="#1B5F95"/><path d="M${CX} ${CY + 18} Q${CX - 9} ${CY + 10} ${CX - 2} ${CY} Q${CX + 2} ${CY + 6} ${CX + 6} ${CY + 4} Q${CX + 9} ${CY + 12} ${CX} ${CY + 18} Z" fill="#9CCAF2"/>`,
};
