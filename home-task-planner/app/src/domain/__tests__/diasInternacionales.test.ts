import {
  ALL_COSTUMES,
  FESTIVALS,
  FESTIVAL_GROUPS,
  anyIntlDay,
  festiveCostume,
  festiveGreeting,
  parseFestivals,
  setIntlDays,
  type FestiveSettings,
} from '../festive';
import { PLAIN_COSTUMES, iconDecor, widgetStripSvg } from '../festiveDecor';
import { INTL_DAYS, INTL_DAY_IDS } from '../intlDays';
import { COSTUME_ICON_BACKGROUND, costumeLayers, mascotSvg } from '../mascot';

const settings = (ids: string[]): FestiveSettings => ({
  source: 'off',
  festivals: parseFestivals(ids.join(',')),
});

describe('días internacionales (0.105, lienzo de UX 44.7)', () => {
  it('son 13 días, cada uno en una fecha distinta y con disfraz e icono propios (ID1 A)', () => {
    expect(INTL_DAYS).toHaveLength(13);
    expect(new Set(INTL_DAYS.map((d) => d.md)).size).toBe(13);
    for (const id of INTL_DAY_IDS) {
      expect(ALL_COSTUMES).toContain(id);
      expect(COSTUME_ICON_BACKGROUND[id]).toHaveLength(2);
    }
  });

  it('van en su propio grupo, fuera de la lista general de fiestas', () => {
    const own = FESTIVALS.filter((f) => f.group === 'Días de la ONU').map((f) => f.id);
    expect(own).toEqual(INTL_DAY_IDS);
    expect(FESTIVAL_GROUPS).not.toContain('Días de la ONU');
  });

  it('de entrada están apagados; el interruptor los enciende y apaga todos (ID3 A)', () => {
    const none = parseFestivals(null);
    expect(anyIntlDay(none)).toBe(false);
    expect(festiveCostume('2027-03-22', settings([]))).toBeNull();
    const all = setIntlDays(parseFestivals('halloween'), true);
    expect(INTL_DAY_IDS.every((id) => all.has(id))).toBe(true);
    expect(all.has('halloween')).toBe(true);
    const off = setIntlDays(all, false);
    expect(anyIntlDay(off)).toBe(false);
    expect(off.has('halloween')).toBe(true);
  });

  it('cada día se puede quitar suelto (ID1 C)', () => {
    const ids = INTL_DAY_IDS.filter((id) => id !== 'water');
    expect(festiveCostume('2027-03-22', settings(ids))).toBeNull();
    expect(festiveCostume('2027-06-16', settings(ids))).toBe('domesticWork');
  });

  it('se muestran como el 8M: símbolo sin ambiente, icono sin adornos, nombre sin felicitar (ID2 B)', () => {
    const s = settings(INTL_DAY_IDS);
    expect(festiveCostume('2027-10-29', s)).toBe('care');
    expect(festiveGreeting('2027-10-29', s)).toBe('Día Internacional de los Cuidados y el Apoyo');
    for (const id of INTL_DAY_IDS) {
      expect(costumeLayers(id).over).toBeTruthy();
      expect(costumeLayers(id).ambient).toBeFalsy();
      expect(PLAIN_COSTUMES.has(id)).toBe(true);
      expect(iconDecor(id, () => true)).toBe('');
      expect(widgetStripSvg(id, 200)).not.toContain('<path');
      expect(mascotSvg('happy', false, false, id)).toContain('<svg');
    }
    for (const d of INTL_DAYS) expect(festiveGreeting(`2027-${d.md}`, s)).not.toMatch(/feliz/i);
  });

  it('si coincide con una fiesta, manda la fiesta (ID4 A), pero va antes que el mes del Orgullo', () => {
    // 25 de noviembre no coincide con nada; 5 de junio cae en el mes del Orgullo.
    const s = settings([...INTL_DAY_IDS, 'pride', 'halloween', 'christmas']);
    expect(festiveCostume('2027-06-05', s)).toBe('environment');
    expect(festiveCostume('2027-06-06', s)).toBe('pride');
    // El 29 de octubre cae en Halloween (25 oct – 1 nov): gana Halloween.
    expect(festiveCostume('2027-10-29', s)).toBe('halloween');
    // El 10 de diciembre cae en Navidad solo desde el 15: aquí gana el día.
    expect(festiveCostume('2027-12-10', s)).toBe('humanRights');
  });
});
