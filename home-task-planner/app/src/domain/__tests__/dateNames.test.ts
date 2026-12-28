import { formatLongDate } from '../dates';
import { dateNames, headerDates, pickHeaderDate } from '../dateNames';

describe('nombres de fecha (0.80)', () => {
  it('el español no cambia', () => {
    expect(dateNames('es').monthsShort[8]).toBe('sept');
    expect(dateNames('es-ES').weekdays[6]).toBe('sábado');
    expect(formatLongDate('2026-12-26')).toBe('Sábado, 26 de diciembre');
  });

  it('las tres longitudes de la cabecera', () => {
    expect(headerDates(new Date(2026, 11, 26, 12))).toEqual({
      long: 'Sábado, 26 de diciembre',
      short: 'Sáb, 26 dic',
      min: 'Sáb 26',
    });
  });

  it('elige la más larga que cabe, sin reducir la letra', () => {
    const d = headerDates(new Date(2026, 11, 26, 12));
    expect(pickHeaderDate(d, () => true)).toBe(d.long);
    expect(pickHeaderDate(d, (t) => t.length <= 11)).toBe('Sáb, 26 dic');
    expect(pickHeaderDate(d, () => false)).toBe('Sáb 26');
  });

  it('otro idioma sale de Intl (o del español si el sistema no lo tiene)', () => {
    const en = dateNames('en');
    expect(en.weekdays).toHaveLength(7);
    expect(en.months[11].toLowerCase()).toContain('dec');
  });
});
