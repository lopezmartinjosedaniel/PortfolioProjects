import { FAQ, searchFaq } from '../faq';

describe('Pregúntale a Hogarín', () => {
  it('encuentra la respuesta por palabras, sin tildes', () => {
    expect(searchFaq('¿Cómo hago que una tarea toque los martes?')[0].id).toBe('dias');
    expect(searchFaq('por qué me toca a mí siempre')[0].id).toBe('reparto');
    expect(searchFaq('no me llegan las notificaciones')[0].id).toBe('avisos');
    expect(searchFaq('cronómetro')[0].id).toBe('tiempo');
    expect(searchFaq('subtareas')[0].id).toBe('pasos');
  });

  it('sin nada escrito enseña todas; sin coincidencias, ninguna', () => {
    expect(searchFaq('  ')).toHaveLength(FAQ.length);
    expect(searchFaq('xilófono')).toEqual([]);
  });

  it('cada pregunta tiene respuesta y claves', () => {
    for (const f of FAQ) {
      expect(f.a.length).toBeGreaterThan(20);
      expect(f.keys.length).toBeGreaterThan(0);
    }
    expect(new Set(FAQ.map((f) => f.id)).size).toBe(FAQ.length);
  });
});
