import { easterSunday, festiveCostume, festiveHelp } from '../festive';
import { mascotSvg } from '../mascot';

describe('Hogarín en fiestas (0.47)', () => {
  it('calcula la Pascua', () => {
    expect(easterSunday(2026)).toBe('2026-04-05');
    expect(easterSunday(2027)).toBe('2027-03-28');
    expect(easterSunday(2024)).toBe('2024-03-31');
  });

  it('elige el disfraz del día', () => {
    expect(festiveCostume('2026-12-14')).toBeNull();
    expect(festiveCostume('2026-12-15')).toBe('christmas');
    expect(festiveCostume('2026-12-25')).toBe('christmas');
    expect(festiveCostume('2026-12-31')).toBe('newYear');
    expect(festiveCostume('2027-01-01')).toBe('newYear');
    expect(festiveCostume('2027-01-05')).toBe('christmas');
    expect(festiveCostume('2027-01-06')).toBe('kings');
    expect(festiveCostume('2027-01-07')).toBeNull();
    expect(festiveCostume('2027-02-14')).toBe('valentine');
    // Carnaval 2027: Miércoles de Ceniza el 10 de febrero; del sábado 6 al martes 9.
    expect(festiveCostume('2027-02-05')).toBeNull();
    expect(festiveCostume('2027-02-06')).toBe('carnival');
    expect(festiveCostume('2027-02-09')).toBe('carnival');
    expect(festiveCostume('2027-02-10')).toBeNull();
    expect(festiveCostume('2026-10-24')).toBeNull();
    expect(festiveCostume('2026-10-31')).toBe('halloween');
    expect(festiveCostume('2026-11-01')).toBe('halloween');
    expect(festiveCostume('2026-11-02')).toBeNull();
  });

  it('el disfraz se dibuja sobre la mascota, también en el widget', () => {
    const plain = mascotSvg('happy');
    const hat = mascotSvg('happy', false, false, 'christmas');
    expect(hat).not.toBe(plain);
    expect(hat).toContain('#D7263D');
    // El antifaz va debajo de la cara: los ojos se ven.
    const mask = mascotSvg('happy', false, false, 'carnival');
    expect(mask.indexOf('#8E44AD')).toBeLessThan(mask.indexOf('fill="#FFFFFF" stroke='));
  });

  it('el ajuste dice qué lleva hoy', () => {
    expect(festiveHelp('2026-12-20')).toMatch(/^Hoy lleva: gorro de Navidad/);
    expect(festiveHelp('2026-06-20')).toMatch(/^Hogarín se viste para las fiestas/);
  });
});
