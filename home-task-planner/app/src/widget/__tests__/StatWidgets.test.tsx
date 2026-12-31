import { buildWidgetTree } from 'react-native-android-widget/lib/module/api/build-widget-tree';

import { streakMessage, type WidgetData, type WidgetItem } from '@/db/widgetData';

import { renderFor } from '../render';
import {
  line,
  STREAK_WIDGET,
  streakLayout,
  TIME_WIDGET,
  timeLayout,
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

  it('se adaptan al tamaño: nada se sale ni se solapa (0.54)', () => {
    for (const [width, height] of [
      [110, 60],
      [150, 100],
      [150, 200],
      [300, 100],
      [320, 320],
    ]) {
      const s = streakLayout({ width, height }, true, 'Te quedan 10');
      // Texto a la izquierda y Hogarín a la derecha: cada columna cabe en alto y en ancho.
      expect(s.padTop + line(s.number) + line(s.text) * s.lines).toBeLessThanOrEqual(
        Math.max(height, line(18) + line(10) + 4),
      );
      expect(s.padTop + s.mascotHeight).toBeLessThanOrEqual(height);
      expect(s.mascotWidth).toBeLessThanOrEqual(width / 2);
      expect(s.textWidth + s.mascotWidth).toBeLessThanOrEqual(width - 24 - 4);
      const t = timeLayout({ width, height }, '1 h 15 min', '4 tareas · llevas 35 min');
      expect(t.padY * 2 + line(t.title) + line(t.big) + line(t.small)).toBeLessThanOrEqual(
        Math.max(height, line(18) + 2 * line(11) + 8),
      );
      // La cifra grande cabe a lo ancho.
      expect(t.big * 0.58 * '1 h 15 min'.length).toBeLessThanOrEqual(Math.max(width - 24, 18 * 6));
    }
    // En 2×1 hay sitio para Hogarín asomando; en uno muy bajo se esconde antes que el texto.
    expect(
      streakLayout({ width: 150, height: 100 }, true, 'Te quedan 10').mascotHeight,
    ).toBeGreaterThan(30);
    // En uno muy pequeño sigue saliendo, más pequeña (0.105.2), sin quitarle sitio al texto.
    const small = streakLayout({ width: 110, height: 60 }, true, 'Te quedan 10');
    expect(small.mascotHeight).toBeGreaterThanOrEqual(12);
    expect(small.textWidth).toBeGreaterThanOrEqual(48);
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

  it('en fiestas, arriba del todo y a lo ancho; fuera de fiestas, nada', () => {
    const size = { width: 150, height: 100 };
    const fiesta = ready({ costume: 'christmas' });
    for (const name of [STREAK_WIDGET, TIME_WIDGET]) {
      const tree = buildWidgetTree(renderFor(name, fiesta, size)) as {
        children: { type: string; props: { height: number } }[];
      };
      expect(tree.children[0].type).toBe('SvgWidget');
      expect(tree.children[0].props.height).toBe(14);
      expect(svgWidths(name, ready(), size)).toEqual([]);
    }
    expect(svgWidths(TIME_WIDGET, fiesta, size)).toEqual([size.width - 24]);
  });

  it('si el widget es muy bajo, la guirnalda sigue, más fina (0.105.2)', () => {
    const low = { width: 150, height: 60 };
    for (const name of [STREAK_WIDGET, TIME_WIDGET]) {
      const tree = buildWidgetTree(renderFor(name, ready({ costume: 'christmas' }), low)) as {
        children: { type: string; props: { height: number } }[];
      };
      expect(tree.children[0].type).toBe('SvgWidget');
      expect(tree.children[0].props.height).toBe(8);
    }
  });
});
