import { CASA_TOOLS, casaTools } from '../casaTools';
import { IDEAS, IDEA_IDS, ideasFor, newIdeas, parseIds, withId, withoutId } from '../ideas';
import { fold } from '../quickAdd';
import { ROOM_TEMPLATES } from '../templates';

const base = {
  roomTypes: new Set(['cocina', 'bano', 'salon', 'dormitorio']),
  applianceKinds: new Set<string>(),
  taskTitles: ROOM_TEMPLATES.flatMap((r) => r.tasks.map((t) => t.title)),
  month: 1,
};

describe('Ideas para tu casa (0.105, lienzo de UX 46.1)', () => {
  it('22 ideas, ids únicos, títulos de 80 caracteres como mucho y con porqué', () => {
    expect(IDEAS).toHaveLength(22);
    expect(new Set(IDEA_IDS).size).toBe(IDEAS.length);
    for (const i of IDEAS) {
      expect(i.title.length).toBeLessThanOrEqual(80);
      expect(i.why.length).toBeGreaterThan(10);
      // Una idea añadida deja de sugerirse: su propio título la cubre.
      expect(i.covered.test(fold(i.title))).toBe(true);
    }
  });

  it('ninguna idea repite una tarea de las plantillas del alta (TR5 A)', () => {
    const titles = base.taskTitles.map(fold);
    for (const i of IDEAS) expect(titles.some((t) => i.covered.test(t))).toBe(false);
  });

  it('según lo que hay: sin cocina no hay ideas de cocina; el lavavajillas añade la suya', () => {
    const noKitchen = ideasFor({ ...base, roomTypes: new Set(['bano']) });
    expect(noKitchen.some((i) => i.room === 'cocina')).toBe(false);
    expect(ideasFor(base).map((i) => i.id)).not.toContain('vaciarLavavajillas');
    expect(
      ideasFor({ ...base, applianceKinds: new Set(['lavavajillas']) }).map((i) => i.id),
    ).toContain('vaciarLavavajillas');
  });

  it('lo que ya cubre una tarea no se sugiere, y la temporada manda', () => {
    const ids = ideasFor({ ...base, taskTitles: [...base.taskTitles, 'Limpiar Microondas'] }).map(
      (i) => i.id,
    );
    expect(ids).not.toContain('microondas');
    expect(ideasFor(base).map((i) => i.id)).not.toContain('radiadores');
    expect(ideasFor({ ...base, month: 10 }).map((i) => i.id)).toContain('radiadores');
  });

  it('descartadas y vistas se guardan sin duplicar; las nuevas son las no vistas', () => {
    let raw = withId(null, 'a');
    raw = withId(raw, 'a');
    expect(parseIds(raw)).toEqual(['a']);
    expect(parseIds(withoutId(raw, 'a'))).toEqual([]);
    expect(parseIds('{roto')).toEqual([]);
    const available = ideasFor(base);
    expect(newIdeas(available, [], [])).toBe(available.length);
    expect(newIdeas(available, [available[0].id], [available[1].id])).toBe(available.length - 2);
  });

  it('Casa: «Ideas para tu casa» con aviso solo si hay nuevas (TR1 A)', () => {
    expect(CASA_TOOLS.find((t) => t.id === 'ideas')?.route).toBe('/ideas');
    const none = { missingCosts: 0, warranties: 0, deep: null, deepSeason: null };
    expect(casaTools(none).find((t) => t.id === 'ideas')?.badge).toBeNull();
    expect(casaTools({ ...none, ideas: 3 })[0]).toMatchObject({ id: 'ideas', badge: '3 nuevas' });
  });
});
