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

  it('las hechas hoy se pueden deshacer y no llevan botones', () => {
    const t = tree([], [item({ status: 'done', completionId: 'c1' })]);
    expect(t).toContain('"completionId":"c1"');
    expect(t).toContain('hecha hoy');
    expect(t).not.toContain(widgetLink('timer', 't1'));
  });

  it('«Hecha» en una compra abre la app para apuntar el coste', () => {
    const t = tree([item({ id: 'c', title: 'Hacer la compra', purchase: true })]);
    expect(t).toContain(widgetLink('cost', 'c'));
    expect(tree([item({})])).not.toContain(widgetLink('cost', 't1'));
  });
});
