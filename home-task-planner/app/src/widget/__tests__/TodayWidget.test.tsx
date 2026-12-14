// No está en el índice del paquete: se importa el módulo (tipos en src/types).
import { buildWidgetTree } from 'react-native-android-widget/lib/module/api/build-widget-tree';

import type { WidgetItem } from '@/db/widgetData';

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

function tree(pending: WidgetItem[], done: WidgetItem[] = []) {
  return JSON.stringify(
    buildWidgetTree(<TodayWidget data={{ kind: 'ready', pending, done, vacation: false }} />),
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
});
