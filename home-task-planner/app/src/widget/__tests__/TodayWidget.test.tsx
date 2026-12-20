// No está en el índice del paquete: se importa el módulo (tipos en src/types).
import { buildWidgetTree } from 'react-native-android-widget/lib/module/api/build-widget-tree';

import { widgetExpression, type WidgetItem } from '@/db/widgetData';
import type { Expression } from '@/domain/mascot';

import { TodayWidget, widgetLink } from '../TodayWidget';

const item = (over: Partial<WidgetItem>): WidgetItem => ({
  id: 't1',
  title: 'Limpiar la nevera',
  roomName: 'Cocina',
  overdueDays: 0,
  status: 'pending',
  completionId: null,
  shopping: false,
  purchase: false,
  ...over,
});

function tree(pending: WidgetItem[], done: WidgetItem[] = [], mascot: Expression | null = null) {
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
      />,
    ),
  );
}

describe('widget Hoy', () => {
  it('cada pendiente lleva temporizador y aplazar; las de compra, también Bring!', () => {
    const t = tree([item({}), item({ id: 'c', title: 'Compra', shopping: true })]);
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
    expect(t).toContain('2 pendientes');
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
    const t = tree([item({ id: 'c', title: 'Hacer la compra', purchase: true })]);
    expect(t).toContain(widgetLink('cost', 'c'));
    expect(tree([item({})])).not.toContain(widgetLink('cost', 't1'));
  });

  it('lleva a Hogarín, con la cara del día, salvo que esté oculta (0.38)', () => {
    const svgs = (t: string) => (t.match(/<svg/g) ?? []).length;
    // Sin mascota: solo los iconos de la fila (temporizador y aplazar).
    expect(svgs(tree([item({})]))).toBe(2);
    expect(svgs(tree([item({})], [], 'happy'))).toBe(3);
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
