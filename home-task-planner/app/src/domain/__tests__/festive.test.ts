import {
  ALL_COSTUMES,
  FESTIVALS,
  countryHoliday,
  easterSunday,
  festiveCostume,
  festiveHelp,
  formatFestivals,
  hijriToGregorian,
  holidayCostume,
  parseFestivals,
  regionOf,
  type FestivalId,
  type FestiveSettings,
} from '../festive';
import { holidayCalendars, needsRefresh, toHolidays } from '../holidayCalendar';
import { mascotSvg } from '../mascot';

const all = new Set(FESTIVALS.map((f) => f.id));
const only = (...ids: FestivalId[]): FestiveSettings => ({
  source: 'off',
  festivals: new Set(ids),
});
const chosen = (date: string) => festiveCostume(date, { source: 'off', festivals: all });

describe('Hogarín en fiestas (0.47; 0.101, SB5)', () => {
  it('calcula la Pascua', () => {
    expect(easterSunday(2026)).toBe('2026-04-05');
    expect(easterSunday(2027)).toBe('2027-03-28');
    expect(easterSunday(2024)).toBe('2024-03-31');
  });

  it('las fiestas de siempre, si se eligen', () => {
    expect(chosen('2026-12-14')).toBeNull();
    expect(chosen('2026-12-15')).toBe('christmas');
    expect(chosen('2026-12-31')).toBe('newYear');
    expect(chosen('2027-01-06')).toBe('kings');
    expect(chosen('2027-01-07')).toBe('christmas'); // Navidad ortodoxa
    expect(chosen('2027-02-14')).toBe('valentine');
    expect(festiveCostume('2027-02-06', only('carnival'))).toBe('carnival');
    expect(festiveCostume('2027-02-10', only('carnival'))).toBeNull();
    expect(chosen('2026-10-31')).toBe('halloween');
    expect(chosen('2026-11-02')).toBe('muertos');
  });

  it('sin elegir nada y sin festivos, no se disfraza', () => {
    expect(festiveCostume('2026-12-20', only())).toBeNull();
    expect(festiveCostume('2026-10-31', only())).toBeNull();
  });

  it('el Orgullo dura todo junio', () => {
    expect(festiveCostume('2027-05-31', only('pride'))).toBeNull();
    expect(festiveCostume('2027-06-01', only('pride'))).toBe('pride');
    expect(festiveCostume('2027-06-30', only('pride'))).toBe('pride');
    expect(festiveCostume('2027-07-01', only('pride'))).toBeNull();
  });

  it('no hay fiestas judías en la lista (36.4)', () => {
    const text = FESTIVALS.map((f) => `${f.label} ${f.group}`).join(' ');
    expect(text).not.toMatch(/jud|janucá|hanukk|pésaj|rosh|yom/i);
  });

  it('fiestas islámicas por el calendario hégira', () => {
    // 1 de Ramadán de 1447 y 1448 (18-2-2026 y 8-2-2027, previsión de los Emiratos).
    expect(hijriToGregorian(1447, 9, 1)).toBe('2026-02-18');
    expect(hijriToGregorian(1448, 9, 1)).toBe('2027-02-08');
    expect(festiveCostume('2027-02-20', only('ramadan'))).toBe('lantern');
    expect(festiveCostume('2027-03-10', only('eidFitr'))).toBe('lantern');
    expect(festiveCostume('2027-05-17', only('eidAdha'))).toBe('lights');
    expect(festiveCostume('2027-07-01', only('ramadan', 'eidFitr', 'eidAdha'))).toBeNull();
  });

  it('fiestas lunisolares por tabla', () => {
    expect(festiveCostume('2027-10-29', only('diwali'))).toBe('diya');
    expect(festiveCostume('2027-03-22', only('holi'))).toBe('holi');
    expect(festiveCostume('2027-02-06', only('lunarNewYear'))).toBe('lunarLantern');
    expect(festiveCostume('2027-03-21', only('nowruz'))).toBe('nowruz');
  });

  it('el aniversario del hogar', () => {
    const s = { ...only('anniversary'), context: { anniversary: '04-12' } };
    expect(festiveCostume('2027-04-12', s)).toBe('anniversary');
    expect(festiveCostume('2027-04-13', s)).toBeNull();
  });

  it('festivos del calendario del móvil: el suyo o el gorro de fiesta', () => {
    const s: FestiveSettings = {
      source: 'calendar',
      festivals: new Set(),
      holidays: [
        { date: '2027-01-06', name: 'Epifanía del Señor' },
        { date: '2027-05-01', name: 'Fiesta del Trabajo' },
      ],
    };
    expect(festiveCostume('2027-01-06', s)).toBe('kings');
    expect(festiveCostume('2027-05-01', s)).toBe('newYear');
    expect(festiveCostume('2027-05-02', s)).toBeNull();
    // Sin festivos leídos (sin permiso), la tabla del país.
    expect(
      festiveCostume('2027-12-25', { source: 'calendar', festivals: new Set(), country: 'ES' }),
    ).toBe('christmas');
  });

  it('festivos por país', () => {
    expect(regionOf('es-ES')).toBe('ES');
    expect(regionOf('es')).toBeNull();
    expect(countryHoliday('2027-10-12', 'ES')).toBe('Fiesta Nacional de España');
    expect(countryHoliday('2027-03-26', 'ES')).toBe('Viernes Santo');
    expect(countryHoliday('2027-01-01', 'ZZ')).toBe('Año Nuevo');
    expect(countryHoliday('2027-12-25', 'ZZ')).toBeNull();
    expect(holidayCostume('Viernes Santo')).toBe('easter');
    expect(holidayCostume('Christmas Day')).toBe('christmas');
    expect(holidayCostume('Día de la Constitución')).toBe('newYear');
  });

  it('las fiestas elegidas se guardan como lista', () => {
    expect(formatFestivals(new Set())).toBeNull();
    expect(parseFestivals('pride,nada,halloween')).toEqual(new Set(['pride', 'halloween']));
    expect(formatFestivals(parseFestivals('pride,halloween'))).toBe('halloween,pride');
  });

  it('cada disfraz se dibuja distinto, también en el widget', () => {
    const plain = mascotSvg('happy');
    const drawn = ALL_COSTUMES.map((c) => mascotSvg('happy', false, false, c));
    for (const svg of drawn) expect(svg).not.toBe(plain);
    expect(new Set(drawn).size).toBe(ALL_COSTUMES.length);
    expect(mascotSvg('happy', false, false, 'christmas')).toContain('#D7263D');
    // El antifaz va debajo de la cara: los ojos se ven.
    const mask = mascotSvg('happy', false, false, 'carnival');
    expect(mask.indexOf('#8E44AD')).toBeLessThan(mask.indexOf('fill="#FFFFFF" stroke='));
  });

  it('el ajuste dice qué lleva hoy', () => {
    expect(festiveHelp('2026-12-20', only('christmas'))).toBe('Hoy lleva gorro de Navidad.');
    expect(
      festiveHelp('2027-10-12', { source: 'country', country: 'ES', festivals: new Set() }),
    ).toBe('Hoy lleva gorro de fiesta: Fiesta Nacional de España.');
    expect(festiveHelp('2026-06-20', only())).toMatch(/^Se viste en los festivos/);
  });
});

describe('calendario de festivos del móvil (0.101, SB5.1)', () => {
  it('reconoce los calendarios de festivos de solo lectura', () => {
    const found = holidayCalendars([
      { id: '1', title: 'Festivos en España', allowsModifications: false },
      { id: '2', title: 'Holidays in United States', allowsModifications: false },
      { id: '3', title: 'Trabajo', allowsModifications: true },
      { id: '4', title: 'Festivos de mi pueblo (míos)', allowsModifications: true },
    ]);
    expect(found.map((c) => c.id)).toEqual(['1', '2']);
  });

  it('se queda con un nombre por día, de los eventos de día completo', () => {
    expect(
      toHolidays([
        { title: 'Navidad', startDate: '2027-12-25T00:00:00.000Z', allDay: true },
        { title: 'Otro', startDate: '2027-12-25T00:00:00.000Z', allDay: true },
        { title: 'Reunión', startDate: '2027-12-20T10:00:00.000Z', allDay: false },
        { title: 'Año Nuevo', startDate: '2027-01-01T00:00:00.000Z', allDay: true },
      ]),
    ).toEqual([
      { date: '2027-01-01', name: 'Año Nuevo' },
      { date: '2027-12-25', name: 'Navidad' },
    ]);
  });

  it('se vuelve a leer cada semana o al cambiar de calendario', () => {
    const cache = { calendarId: '1', fetchedOn: '2027-01-01', items: [] };
    expect(needsRefresh(null, '1', '2027-01-02')).toBe(true);
    expect(needsRefresh(cache, '1', '2027-01-07')).toBe(false);
    expect(needsRefresh(cache, '1', '2027-01-08')).toBe(true);
    expect(needsRefresh(cache, '2', '2027-01-02')).toBe(true);
  });
});
