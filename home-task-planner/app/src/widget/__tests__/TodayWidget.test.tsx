// No está en el índice del paquete: se importa el módulo (tipos en src/types).
import { buildWidgetTree } from 'react-native-android-widget/lib/module/api/build-widget-tree';

import { widgetExpression, type WidgetItem } from '@/db/widgetData';
import type { Expression } from '@/domain/mascot';

import type { WidgetSize } from '../StatWidgets';
import { edgeStrip } from '../svg';
import { ACTION_DONE, compactPad, todayLayout, TodayWidget, widgetLink } from '../TodayWidget';

/** 4×3: cabecera, la siguiente destacada y la lista con todas las acciones. */
const BIG: WidgetSize = { width: 300, height: 280 };

const item = (over: Partial<WidgetItem>): WidgetItem => ({
  id: 't1',
  title: 'Limpiar la nevera',
  roomName: 'Cocina',
  overdueDays: 0,
  status: 'pending',
  completionId: null,
  shopping: false,
  purchase: false,
  waiting: false,
  ...over,
});

function tree(
  pending: WidgetItem[],
  done: WidgetItem[] = [],
  mascot: Expression | null = null,
  size: WidgetSize = BIG,
) {
  return JSON.stringify(
    buildWidgetTree(
      <TodayWidget
        data={{
          kind: 'ready',
          mascot,
          pending,
          done,
          vacation: false,
          streak: 0,
          pendingMinutes: 0,
          doneMinutes: 0,
        }}
        size={size}
      />,
    ),
  );
}

describe('widget Hoy', () => {
  it('en grande, las de la lista llevan temporizador y aplazar; las de compra, también Bring!', () => {
    const t = tree([
      item({ id: 'x', title: 'Primera' }),
      item({}),
      item({ id: 'c', title: 'Compra', shopping: true }),
    ]);
    expect(t).toContain(widgetLink('timer', 't1'));
    expect(t).toContain(widgetLink('postpone', 't1'));
    expect(t).not.toContain(widgetLink('bring', 't1'));
    expect(t).toContain(widgetLink('bring', 'c'));
  });

  it('solo muestra lo vencido y lo pendiente, no lo hecho', () => {
    const t = tree(
      [item({ id: 'v', title: 'Vencida', status: 'overdue', overdueDays: 2 }), item({})],
      [item({ id: 'h', title: 'Ya hecha', status: 'done', completionId: 'c1' })],
    );
    expect(t).toContain('vencida hace 2 días');
    expect(t).toContain('Limpiar la nevera');
    expect(t).not.toContain('Ya hecha');
    expect(t).not.toContain('"completionId":"c1"');
    expect(t).toContain('1 de 3'); // la hecha cuenta en el progreso
  });

  it('sin pendientes dice cuántas se han hecho hoy', () => {
    const t = tree(
      [],
      [item({ status: 'done', completionId: 'c1' }), item({ id: 'b', status: 'done' })],
    );
    expect(t).toContain('Todo al día');
    expect(t).toContain('Hoy se han hecho 2 tareas.');
    expect(t).not.toContain('Limpiar la nevera');
    expect(tree([])).toContain('Nada pendiente para hoy.');
  });

  it('«Hecha» en una compra abre la app para apuntar el coste', () => {
    for (const size of [BIG, { width: 260, height: 180 }, { width: 260, height: 70 }]) {
      const t = tree([item({ id: 'c', title: 'Hacer la compra', purchase: true })], [], null, size);
      expect(t).toContain(widgetLink('cost', 'c'));
      expect(t).not.toContain(`"taskId":"c"`);
    }
    expect(tree([item({})])).not.toContain(widgetLink('cost', 't1'));
  });

  it('«Hecha» en una encadenada que espera abre la app para preguntar (0.82)', () => {
    for (const size of [BIG, { width: 260, height: 180 }, { width: 260, height: 70 }]) {
      const t = tree([item({ id: 'w', title: 'Tender la ropa', waiting: true })], [], null, size);
      expect(t).toContain(widgetLink('chain', 'w'));
      expect(t).not.toContain(`"taskId":"w"`);
    }
  });

  it('lleva a Hogarín, con la cara del día, salvo que esté oculta (0.38)', () => {
    const svgs = (t: string) => (t.match(/<svg/g) ?? []).length;
    // Sin mascota: solo los iconos de la fila de la lista (temporizador y aplazar).
    const two = [item({ id: 'x' }), item({})];
    expect(svgs(tree(two))).toBe(2);
    expect(svgs(tree(two, [], 'happy'))).toBe(3);
    // Sin pendientes, sale grande en el mensaje y no junto a «Hoy».
    expect(svgs(tree([], [], 'celebrate'))).toBe(1);

    const over = item({ status: 'overdue', overdueDays: 1 });
    expect(widgetExpression([item({})], 0, false)).toBe('happy');
    expect(widgetExpression([item({})], 1, false)).toBe('wink');
    expect(widgetExpression([over, over, over], 0, false)).toBe('worried');
    expect(widgetExpression([], 2, false)).toBe('celebrate');
    expect(widgetExpression([], 0, false)).toBe('happy');
    expect(widgetExpression([], 0, true)).toBe('sleepy');
  });
});

describe('widget Hoy adaptable (0.56)', () => {
  const four = [
    item({ id: 'a', title: 'Fregar los platos', status: 'overdue', overdueDays: 1 }),
    item({ id: 'b', title: 'Poner la lavadora' }),
    item({ id: 'c', title: 'Regar las plantas' }),
    item({ id: 'd', title: 'Barrer la entrada' }),
  ];

  it('elige qué enseñar según el alto', () => {
    expect(todayLayout({ width: 260, height: 70 }).mode).toBe('compact');
    expect(todayLayout({ width: 260, height: 110 }).mode).toBe('compact');
    expect(todayLayout({ width: 260, height: 140 })).toMatchObject({
      mode: 'summary',
      extraLines: 0,
    });
    expect(todayLayout({ width: 260, height: 160 })).toMatchObject({
      mode: 'summary',
      extraLines: 1,
    });
    // El hueco de 4×2 se llena con más filas de una línea (0.105.3, lienzo 50.2 WG5 A).
    expect(todayLayout({ width: 260, height: 190 })).toMatchObject({
      mode: 'summary',
      extraLines: 2,
    });
    expect(todayLayout({ width: 260, height: 214 })).toMatchObject({
      mode: 'summary',
      extraLines: 3,
    });
    expect(todayLayout({ width: 260, height: 260 }).mode).toBe('list');
  });

  it('4×1: la siguiente tarea con «Hecha» y cuántas quedan', () => {
    const t = tree(four, [], 'happy', { width: 260, height: 70 });
    expect(t).toContain('Fregar los platos');
    expect(t).toContain('Siguiente · 4 pendientes');
    expect(t).toContain('"text":"Hecha"');
    expect(t).toContain(`"clickAction":"${ACTION_DONE}"`);
    expect(t).not.toContain('Poner la lavadora');
    expect(t).not.toContain(widgetLink('timer', 'a'));
  });

  it('4×2: cabecera con el progreso, la siguiente destacada y «+N más»', () => {
    const t = tree(four, [item({ id: 'h', status: 'done' })], 'happy', { width: 260, height: 180 });
    expect(t).toContain('1 de 5');
    expect(t).toContain('Fregar los platos');
    expect(t).toContain('Poner la lavadora');
    expect(t).toContain('+2 más');
    expect(t).not.toContain('Regar las plantas');
    // Con más alto, más filas: la última lleva «+N más».
    const tall = tree(four, [], 'happy', { width: 300, height: 190 });
    expect(tall).toContain('Regar las plantas');
    expect(tall).toContain('+1 más');
  });

  it('Hogarín junto a «Hoy» mide 40 dp (0.105.3, lienzo 50.2 WG4 B)', () => {
    const t = tree(four, [], 'happy', { width: 300, height: 190 });
    expect(t).toContain('"height":40,"width":40');
  });

  it('cada parte cabe en su alto: nada se corta', () => {
    for (const height of [40, 60, 90, 110, 120, 140, 160, 180, 200, 230, 260, 320]) {
      const { mode, extraLines } = todayLayout({ width: 260, height });
      const header = 40 + 8;
      const featured = 54;
      const used =
        mode === 'compact'
          ? compactPad(height) * 2 + Math.min(36, height - compactPad(height) * 2)
          : 20 +
            header +
            featured +
            (extraLines > 0 ? 8 + extraLines * 21 + (extraLines - 1) * 6 : 0) +
            (mode === 'list' ? 8 + 92 : 0);
      expect(used).toBeLessThanOrEqual(height);
    }
  });

  it('sin pendientes, en 4×1: Hogarín y el resumen en una fila', () => {
    const t = tree([], [item({ status: 'done' })], 'celebrate', { width: 260, height: 70 });
    expect(t).toContain('¡Todo al día!');
    expect(t).toContain('Hoy se ha hecho 1 tarea.');
  });
});

describe('franja de fiesta (0.105, WG1 B + D)', () => {
  const festive = (size: WidgetSize, greeting: string | null = '¡Felices fiestas!') =>
    JSON.stringify(
      buildWidgetTree(
        <TodayWidget
          data={{
            kind: 'ready',
            mascot: 'happy',
            costume: 'christmas',
            greeting,
            pending: [item({})],
            done: [],
            vacation: false,
            streak: 0,
            pendingMinutes: 0,
            doneMinutes: 0,
          }}
          size={size}
        />,
      ),
    );

  it('con disfraz y sitio, arriba van el saludo y el cordel con adornos', () => {
    const t = festive(BIG);
    expect(t).toContain('¡Felices fiestas!');
    expect(t).toContain('viewBox=\\"0 0 ');
    expect(t).not.toContain('¡Feliz 8M');
  });

  it('la guirnalda va de borde a borde y el saludo, en su línea debajo (0.105.3, WG7 A)', () => {
    const t = festive({ width: 362, height: 190 });
    const e = edgeStrip(362, 22, 14);
    expect(t).toContain(
      `"height":14,"width":${e.width},"margin":{"top":0,"right":0,"bottom":0,"left":${e.margin}}`,
    );
    expect(e.margin).toBeLessThanOrEqual(8);
    expect(t).toContain('"text":"¡Felices fiestas!"');
  });

  it('en 4×1, guirnalda fina sin saludo: el dibujo sale sin apretar lo demás (0.105.2)', () => {
    const t = festive({ width: 300, height: 70 });
    expect(t).not.toContain('"text":"¡Felices fiestas!"');
    expect(t).toContain(`"height":8,"width":${edgeStrip(300, 22, 8).width}`);
    expect(t).toContain('"text":"Hecha"');
  });

  it('sin disfraz no hay franja', () => {
    expect(tree([item({})])).not.toContain('Hogarín está de fiesta');
  });
});
