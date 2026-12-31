import { casaTools } from '../casaTools';

const none = { missingCosts: 0, warranties: 0, deep: null, deepSeason: null };

describe('herramientas de Casa (0.103, VC1–VC4)', () => {
  it('sin nada pendiente: orden fijo y sin avisos', () => {
    const t = casaTools(none);
    expect(t.map((x) => x.label)).toEqual([
      'Visitas',
      'A fondo',
      'Mantenimiento',
      'Gastos',
      'Bajar el ritmo',
      'Ideas para tu casa',
      'Cómo se hace',
    ]);
    expect(t.every((x) => x.badge === null)).toBe(true);
  });

  it('lo que tiene aviso pasa delante, en el orden fijo', () => {
    const t = casaTools({ ...none, missingCosts: 2, warranties: 1 });
    expect(t.map((x) => x.id)).toEqual([
      'mantenimiento',
      'gastos',
      'visitas',
      'a-fondo',
      'ritmo',
      'ideas',
      'guias',
    ]);
    expect(t[0].badge).toBe('1 garantía');
    expect(t[1].badge).toBe('2 sin coste');
  });

  it('A fondo: la temporada o cómo va el plan', () => {
    expect(casaTools({ ...none, deepSeason: 'de primavera' })[0].badge).toBe('primavera');
    expect(
      casaTools({ ...none, deepSeason: 'de otoño', deep: { done: 3, total: 9 } })[0].badge,
    ).toBe('3 de 9');
  });

  it('plural de garantías', () => {
    expect(casaTools({ ...none, warranties: 3 })[0].badge).toBe('3 garantías');
  });
});
