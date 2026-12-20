import { buildWidgetTree } from 'react-native-android-widget/lib/module/api/build-widget-tree';

import { streakMessage, type WidgetData, type WidgetItem } from '@/db/widgetData';

import { renderFor } from '../render';
import { STREAK_WIDGET, TIME_WIDGET, timeWidgetText } from '../StatWidgets';

const item = (over: Partial<WidgetItem> = {}): WidgetItem => ({
  id: 't1',
  title: 'Fregar',
  roomName: 'Cocina',
  overdueDays: 0,
  status: 'pending',
  completionId: null,
  shopping: false,
  purchase: false,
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
});
