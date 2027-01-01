import { CASA_TOOLS, casaTools, MOVED_TOOLS_NOTICE } from '../casaTools';

const none = { warranties: 0, deep: null, deepSeason: null };

describe('herramientas de Casa (0.106, lienzo de UX 51.2, MV1–MV5)', () => {
  it('en Casa solo quedan las de la casa, en orden fijo y sin avisos', () => {
    const t = casaTools(none);
    expect(t.map((x) => x.label)).toEqual(['A fondo', 'Mantenimiento', 'Ideas para tu casa']);
    expect(t.every((x) => x.badge === null)).toBe(true);
    // Cada fila sin aviso dice para qué sirve.
    expect(t.every((x) => x.hint.length > 0 && x.hint.length <= 24)).toBe(true);
  });

  it('Visitas, Gastos, Bajar el ritmo y Cómo se hace ya no están en Casa', () => {
    const routes = CASA_TOOLS.map((t) => t.route);
    for (const r of ['/visitas', '/gastos', '/ritmo', '/guias']) expect(routes).not.toContain(r);
  });

  it('el aviso de una vez dice dónde está cada una (MV6 A)', () => {
    expect(MOVED_TOOLS_NOTICE).toContain('Visitas está en Calendario');
    expect(MOVED_TOOLS_NOTICE).toContain('Gastos y Bajar el ritmo, en Hogar');
    expect(MOVED_TOOLS_NOTICE).toContain('en cada tarea y en Ayuda');
  });

  it('lo que tiene aviso pasa delante, en el orden fijo', () => {
    const t = casaTools({ ...none, warranties: 1, ideas: 2 });
    expect(t.map((x) => x.id)).toEqual(['mantenimiento', 'ideas', 'a-fondo']);
    expect(t[0].badge).toBe('1 garantía');
    expect(t[1].badge).toBe('2 nuevas');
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
