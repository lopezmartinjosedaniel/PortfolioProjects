import { buildWidgetTree } from 'react-native-android-widget/lib/module/api/build-widget-tree';

import type { WidgetData } from '@/db/widgetData';

import { renderFor } from '../render';
import { sizedSvg } from '../svg';

describe('SVG con su tamaño en los widgets (0.105.2)', () => {
  it('añade el ancho y el alto de la caja, sin tocar uno que ya lo tenga', () => {
    expect(sizedSvg('<svg viewBox="0 0 10 2"><path/></svg>', 120, 14)).toBe(
      '<svg width="120" height="14" viewBox="0 0 10 2"><path/></svg>',
    );
    const own = '<svg width="5" height="5" viewBox="0 0 5 5"/>';
    expect(sizedSvg(own, 20, 20)).toBe(own);
  });

  it('la guirnalda y Hogarín asomando se dibujan del tamaño de su caja', () => {
    const data: WidgetData = {
      kind: 'ready',
      costume: 'newYear',
      mascot: 'celebrate',
      pending: [],
      done: [],
      vacation: false,
      streak: 3,
      pendingMinutes: 0,
      doneMinutes: 46,
    };
    const svgs: { svg: string; w: number; h: number }[] = [];
    const walk = (n: { type: string; props: Record<string, unknown>; children?: unknown[] }) => {
      if (n.type === 'SvgWidget')
        svgs.push({
          svg: String(n.props.svgString),
          w: Number(n.props.width),
          h: Number(n.props.height),
        });
      (n.children as (typeof n)[] | undefined)?.forEach(walk);
    };
    for (const name of ['Hoy', 'Racha', 'Tiempo'])
      walk(buildWidgetTree(renderFor(name, data, { width: 200, height: 130 })) as never);
    expect(svgs.length).toBeGreaterThan(4);
    for (const { svg, w, h } of svgs) expect(svg).toContain(`<svg width="${w}" height="${h}"`);
  });
});
