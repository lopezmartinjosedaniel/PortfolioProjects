import { MAX_STEP_LENGTH } from '../steps';
import { CASA_TOOLS } from '../casaTools';
import {
  GUIDE_GROUPS,
  GUIDE_IDS,
  allGuides,
  searchGuides,
  guideAsSteps,
  guideFor,
  guideVideoUrl,
  markSeen,
  parseSeen,
  showGuideHint,
} from '../taskGuides';
import { ROOM_TEMPLATES } from '../templates';

describe('guías de tareas (0.105, lienzo de UX 45)', () => {
  it('todas las tareas de las plantillas tienen guía (TG3 A)', () => {
    for (const room of ROOM_TEMPLATES) {
      for (const t of room.tasks) expect(guideFor(t.title)).not.toBeNull();
    }
  });

  it('reconoce tareas propias con un título parecido, con o sin tildes', () => {
    expect(guideFor('Fregar suelo cocina')?.id).toBe('mop');
    expect(guideFor('limpiar el bano de arriba')?.id).toBe('bathroom');
    expect(guideFor('Tender y recoger la ropa')?.id).toBe('hang');
    expect(guideFor('Recoger el salón')?.id).toBe('tidy');
    expect(guideFor('Ordenar el zapatero')?.id).toBe('shoes');
    expect(guideFor('Pagar el alquiler')).toBeNull();
  });

  it('cada guía tiene qué necesitas y entre 3 y 6 pasos que caben como pasos (TG2 A + C)', () => {
    expect(new Set(GUIDE_IDS).size).toBe(GUIDE_IDS.length);
    for (const room of ROOM_TEMPLATES) {
      for (const t of room.tasks) {
        const g = guideFor(t.title)!;
        expect(g.needs.length).toBeGreaterThan(0);
        expect(g.steps.length).toBeGreaterThanOrEqual(3);
        expect(g.steps.length).toBeLessThanOrEqual(6);
        expect(guideAsSteps(g, MAX_STEP_LENGTH)).toEqual(g.steps);
      }
    }
  });

  it('las guías con productos de limpieza avisan de no mezclar lejía', () => {
    expect(guideFor('Limpiar el baño')?.safety).toMatch(/lejía/);
    expect(guideFor('Fregar el suelo')?.safety).toMatch(/lejía/);
  });

  it('el vídeo es una búsqueda de YouTube con el nombre de la tarea (TG4 A)', () => {
    const url = guideVideoUrl(guideFor('Fregar el suelo')!);
    expect(url.startsWith('https://www.youtube.com/results?search_query=')).toBe(true);
    expect(decodeURIComponent(url)).toContain('cómo fregar el suelo');
  });

  it('el aviso de primera vez sale solo si te toca, no está hecha y no la has visto (TG5 C)', () => {
    const guide = guideFor('Fregar el suelo');
    const base = { guide, mine: true, done: false, seenRaw: null, hintsOff: false };
    expect(showGuideHint(base)).toBe(true);
    expect(showGuideHint({ ...base, mine: false })).toBe(false);
    expect(showGuideHint({ ...base, done: true })).toBe(false);
    expect(showGuideHint({ ...base, hintsOff: true })).toBe(false);
    expect(showGuideHint({ ...base, seenRaw: markSeen(null, 'mop') })).toBe(false);
    expect(showGuideHint({ ...base, guide: null })).toBe(false);
    expect([...parseSeen(markSeen('dishes', 'mop'))]).toEqual(['dishes', 'mop']);
  });
});

describe('apartado «Cómo se hace» (0.105, lienzo de UX 45.2)', () => {
  it('lista todas las guías, cada una en un grupo conocido (TG8 A)', () => {
    const all = allGuides();
    expect(all.map((g) => g.id)).toEqual(GUIDE_IDS);
    for (const g of all) expect(GUIDE_GROUPS).toContain(g.group);
  });

  it('busca sin tildes ni mayúsculas, en el título y los pasos (TG7 A)', () => {
    expect(searchGuides('FREGAR').map((g) => g.id)).toEqual(
      expect.arrayContaining(['dishes', 'mop']),
    );
    expect(searchGuides('cajetin').map((g) => g.id)).toContain('laundry');
    expect(searchGuides('alquiler')).toEqual([]);
    expect(searchGuides('  ')).toHaveLength(GUIDE_IDS.length);
  });

  it('Casa tiene la herramienta «Cómo se hace» (TG6 C)', () => {
    const tool = CASA_TOOLS.find((t) => t.id === 'guias');
    expect(tool?.route).toBe('/guias');
  });
});
