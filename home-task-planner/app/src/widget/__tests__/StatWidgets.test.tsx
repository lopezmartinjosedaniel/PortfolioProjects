import { buildWidgetTree } from 'react-native-android-widget/lib/module/api/build-widget-tree';

import { streakMessage, type WidgetData, type WidgetItem } from '@/db/widgetData';

import { renderFor } from '../render';
import { edgeStrip } from '../svg';
import {
  line,
  MASCOT_EDGE,
  STREAK_WIDGET,
  streakLayout,
  TIME_WIDGET,
  timeIsTall,
  timeLayout,
  timeMascot,
  timeProgress,
  timeWidgetText,
} from '../StatWidgets';

const item = (over: Partial<WidgetItem> = {}): WidgetItem => ({
  id: 't1',
  title: 'Fregar',
  roomName: 'Cocina',
  overdueDays: 0,
  status: 'pending',
  completionId: null,
  shopping: false,
  purchase: false,
  waiting: false,
  ...over,
});

const ready = (over: Partial<Extract<WidgetData, { kind: 'ready' }>> = {}): WidgetData => ({
  kind: 'ready',
  mascot: 'happy',
  pending: [item(), item({ id: 't2' })],
  done: [],
  vacation: false,
  streak: 5,
  pendingMinutes: 75,
  doneMinutes: 35,
  ...over,
});

describe('widgets «Racha» y «Tiempo de hoy» (0.50)', () => {
  it('la racha, con la frase de Hogarín según el día', () => {
    expect(streakMessage(ready())).toBe('Te quedan 2 para seguir la racha');
    expect(streakMessage(ready({ streak: 0, pending: [item()] }))).toBe('Te queda 1 tarea');
    expect(streakMessage(ready({ pending: [], done: [item()] }))).toBe('¡Todo hecho por hoy!');
    expect(
      streakMessage(
        ready({ pending: [1, 2, 3].map((i) => item({ id: `v${i}`, status: 'overdue' })) }),
      ),
    ).toBe('Hay 3 vencidas: ¡vamos!');
    expect(streakMessage(ready({ vacation: true }))).toBe('De vacaciones: la racha espera');
    const t = JSON.stringify(buildWidgetTree(renderFor(STREAK_WIDGET, ready())));
    expect(t).toContain('"5"');
    expect(t).toContain('Te quedan 2 para seguir la racha');
  });

  it('el tiempo: lo que queda o, si no queda nada, lo hecho', () => {
    expect(timeWidgetText(ready())).toEqual({
      title: 'Te queda hoy',
      big: '1 h 15 min',
      sub: '2 tareas · llevas 35 min',
    });
    expect(timeWidgetText(ready({ pending: [], done: [item()] }))).toEqual({
      title: 'Hecho hoy',
      big: '35 min',
      sub: '¡Todo al día!',
    });
    expect(timeWidgetText({ kind: 'no-home', mascot: null }).sub).toBe('Abre Hogarín');
    const t = JSON.stringify(buildWidgetTree(renderFor(TIME_WIDGET, ready())));
    expect(t).toContain('1 h 15 min');
  });

  it('sin Hogarín (oculta en Ajustes), no la dibuja', () => {
    const t = JSON.stringify(buildWidgetTree(renderFor(STREAK_WIDGET, ready({ mascot: null }))));
    expect(t).not.toContain('M50 10');
  });

  it('se adaptan al tamaño: nada se sale ni se solapa (0.54, 0.105.3)', () => {
    for (const [width, height] of [
      [120, 80],
      [138, 96],
      [150, 100],
      [138, 190],
      [300, 100],
      [320, 320],
    ]) {
      // «Racha» centrada: cifra, frase y Hogarín debajo caben en alto; la frase, a lo ancho.
      const top = 6 + (height >= 110 ? 14 : 8) + 2;
      const s = streakLayout({ width, height }, true, 'Te quedan 10', 2, top);
      expect(top + line(s.number) + line(s.text) + s.mascotHeight).toBeLessThanOrEqual(height);
      expect(s.mascotWidth).toBeLessThanOrEqual(s.inner);
      expect(s.text * 0.58 * 'Te quedan 10'.length).toBeLessThanOrEqual(s.inner);
      const t = timeLayout({ width, height }, '1 h 15 min', '4 tareas · llevas 35 min');
      expect(t.padY * 2 + line(t.title) + line(t.big) + line(t.small)).toBeLessThanOrEqual(
        Math.max(height, line(18) + 2 * line(11) + 8),
      );
      // La cifra grande cabe a lo ancho.
      expect(t.big * 0.58 * '1 h 15 min'.length).toBeLessThanOrEqual(Math.max(width - 24, 18 * 6));
    }
    // En 2×1 de un móvil típico (138 × 96) Hogarín asoma debajo de la frase; en 2×2, grande.
    expect(
      streakLayout({ width: 138, height: 96 }, true, '¡Todo hecho!', 1, 16).mascotHeight,
    ).toBeGreaterThanOrEqual(24);
    expect(
      streakLayout({ width: 138, height: 190 }, true, '¡Todo hecho!', 1, 22).mascotHeight,
    ).toBeGreaterThan(70);
    // Oculta en Ajustes: sin Hogarín.
    expect(streakLayout({ width: 138, height: 96 }, false, '¡Todo hecho!').mascotHeight).toBe(0);
  });

  it('«Tiempo de hoy»: Hogarín asomando a la derecha; en alto, debajo y centrada (0.105.3)', () => {
    // 3×1: a la derecha, como mucho un 36 % del ancho, y el texto con su sitio.
    const row = timeMascot({ width: 213, height: 96 }, 22);
    expect(row.height).toBeGreaterThanOrEqual(50);
    expect(row.height).toBeLessThanOrEqual(96 - 22);
    expect(row.width).toBeLessThanOrEqual((213 - 24) * 0.36 + 1);
    expect(row.textWidth + row.width + 6 + MASCOT_EDGE).toBeLessThanOrEqual(213 - 24);
    // En el mínimo (180 × 70) sigue saliendo, y «1 h 15 min» cabe.
    const min = timeMascot({ width: 180, height: 70 }, 16);
    expect(min.height).toBeGreaterThanOrEqual(30);
    const l = timeLayout({ width: min.textWidth + 24, height: 54 }, '1 h 15 min', '4 tareas');
    expect(l.big * 0.58 * '1 h 15 min'.length).toBeLessThanOrEqual(Math.max(min.textWidth, 18 * 6));
    // 2×2: más alto que ancho, Hogarín debajo del texto y más grande que a la derecha.
    expect(timeIsTall({ width: 138, height: 190 })).toBe(true);
    const tall = timeMascot({ width: 138, height: 190 }, 22, 70);
    expect(tall.height).toBeGreaterThan(timeMascot({ width: 138, height: 96 }, 22).height);
    expect(tall.width).toBeLessThanOrEqual(138 - 24);
    const tree = JSON.stringify(
      buildWidgetTree(
        renderFor(TIME_WIDGET, ready({ costume: 'newYear' }), { width: 213, height: 96 }),
      ),
    );
    expect(tree).toContain('"accessibilityLabel"');
  });

  it('en un widget estrecho, la frase corta (sin «para seguir la racha»)', () => {
    expect(streakMessage(ready(), true)).toBe('Te quedan 2');
    const t = JSON.stringify(
      buildWidgetTree(renderFor(STREAK_WIDGET, ready(), { width: 150, height: 100 })),
    );
    expect(t).toContain('"Te quedan 2"');
    const wide = JSON.stringify(
      buildWidgetTree(renderFor(STREAK_WIDGET, ready(), { width: 320, height: 160 })),
    );
    expect(wide).toContain('Te quedan 2 para seguir la racha');
    // En estrecho, cada frase cabe en una línea centrada (0.105.3).
    expect(streakMessage(ready({ vacation: true }), true)).toBe('De vacaciones');
    const late = { ...item(), status: 'overdue' as const, overdueDays: 2 };
    expect(streakMessage(ready({ pending: [late, late, late] }), true)).toBe('3 vencidas');
  });

  it('el caso del pantallazo (3×1, ~101 dp): las tres líneas y la barra caben (0.54.1)', () => {
    const t = timeLayout({ width: 223, height: 101 }, '15 min', '1 tarea · llevas 13 min');
    const total = t.padY * 2 + line(t.title) + line(t.big) + line(t.small) + (t.bar ? 10 : 0);
    expect(total).toBeLessThanOrEqual(101 - 4);
  });

  it('«Tiempo de hoy» lleva la barra de lo hecho si hay alto (0.54)', () => {
    expect(timeProgress(ready())).toBeCloseTo(35 / 110);
    expect(timeProgress(ready({ doneMinutes: 0, pendingMinutes: 0 }))).toBe(0);
    expect(timeLayout({ width: 225, height: 100 }, '1 h 15 min', '4 tareas').bar).toBe(true);
    expect(timeLayout({ width: 225, height: 70 }, '1 h 15 min', '4 tareas').bar).toBe(false);
  });
});

describe('guirnalda de fiesta en «Racha» y «Tiempo de hoy» (0.105.1, lienzo 44.5)', () => {
  const svgWidths = (name: string, data: WidgetData, size: { width: number; height: number }) => {
    const out: number[] = [];
    const walk = (n: { type: string; props: Record<string, unknown>; children?: unknown[] }) => {
      if (n.type === 'SvgWidget' && String(n.props.svgString).includes('viewBox="0 0 ')) {
        const h = Number(n.props.height);
        if (h === 14) out.push(Number(n.props.width));
      }
      (n.children as (typeof n)[] | undefined)?.forEach(walk);
    };
    walk(buildWidgetTree(renderFor(name, data, size)) as never);
    return out;
  };

  it('en fiestas, arriba del todo y de borde a borde; fuera de fiestas, nada (0.105.3)', () => {
    const size = { width: 150, height: 120 };
    const fiesta = ready({ costume: 'christmas' });
    for (const name of [STREAK_WIDGET, TIME_WIDGET]) {
      const tree = buildWidgetTree(renderFor(name, fiesta, size)) as {
        children: { type: string; props: { height: number; width: number; marginLeft: number } }[];
      };
      const strip = tree.children[0];
      expect(strip.type).toBe('SvgWidget');
      expect(strip.props.height).toBe(14);
      // Nace donde la esquina redondeada toca el hilo: a pocos dp del borde, no a 12.
      const e = edgeStrip(150, 24, 14);
      expect(strip.props.width).toBe(e.width);
      expect(e.margin).toBeLessThanOrEqual(8);
      expect(e.width + e.margin * 2).toBeLessThanOrEqual(150);
      expect(svgWidths(name, ready(), size)).toEqual([]);
    }
  });

  it('si el widget es bajo, la guirnalda sigue, más fina (0.105.2); en «Racha», por debajo de 110 dp', () => {
    const low = { width: 150, height: 70 };
    for (const name of [STREAK_WIDGET, TIME_WIDGET]) {
      const tree = buildWidgetTree(renderFor(name, ready({ costume: 'christmas' }), low)) as {
        children: { type: string; props: { height: number } }[];
      };
      expect(tree.children[0].type).toBe('SvgWidget');
      expect(tree.children[0].props.height).toBe(8);
    }
    const racha = buildWidgetTree(
      renderFor(STREAK_WIDGET, ready({ costume: 'christmas' }), { width: 138, height: 96 }),
    ) as { children: { props: { height: number } }[] };
    expect(racha.children[0].props.height).toBe(8);
  });
});

describe('tamaños mínimos de los widgets (0.105.4)', () => {
  // Android cuenta las filas con la celda en horizontal (la más baja, a veces < 60 dp): un alto
  // mínimo mayor obliga a dos filas y, una vez ampliado, el widget ya no se puede reducir.
  const providers = (
    require('../../../app.json') as {
      expo: {
        plugins: (
          string | [string, { widgets?: { name: string; minWidth: string; minHeight: string }[] }]
        )[];
      };
    }
  ).expo.plugins.flatMap((p) => (Array.isArray(p) && p[1].widgets ? p[1].widgets : []));

  it('caben en una fila de alto en cualquier lanzador', () => {
    expect(providers.map((w) => w.name).sort()).toEqual(['Hoy', 'Racha', 'Tiempo']);
    for (const w of providers) expect(parseInt(w.minHeight, 10)).toBeLessThanOrEqual(50);
  });

  it('el ancho mínimo deja leer todo (Racha 120, Tiempo 180, Hoy 300 dp)', () => {
    const width = Object.fromEntries(providers.map((w) => [w.name, parseInt(w.minWidth, 10)]));
    expect(width).toEqual({ Hoy: 300, Racha: 120, Tiempo: 180 });
  });
});
