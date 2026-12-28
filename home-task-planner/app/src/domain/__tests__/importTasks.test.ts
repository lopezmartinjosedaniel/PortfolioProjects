import { exportCsv } from '../exportData';
import { isDuplicate, parseTaskCsv, parseTaskList, roomTypeFor } from '../importTasks';

const TODAY = '2026-12-28';
const ROOMS = [
  { id: 'r-bano', name: 'Baño' },
  { id: 'r-cocina', name: 'Cocina' },
  { id: 'r-salon', name: 'Salón' },
];

describe('importar tareas (0.95, QD1)', () => {
  it('entiende una lista pegada con habitación delante y «cada…» detrás', () => {
    const { items, skipped } = parseTaskList(
      [
        'Baño: limpiar el váter cada semana',
        '- [ ] Cocina: fregar a diario',
        '2. Cambiar las sábanas cada 15 días',
        'Terraza: regar las plantas cada 3 días',
        'Limpiar la nevera',
        '',
        '   ',
      ].join('\n'),
      TODAY,
      ROOMS,
      'r-salon',
    );
    expect(skipped).toBe(0);
    expect(items.map((i) => [i.title, i.roomId, i.newRoom, i.frequencyDays, i.guessed])).toEqual([
      ['Limpiar el váter', 'r-bano', null, 7, false],
      ['Fregar', 'r-cocina', null, 1, false],
      ['Cambiar las sábanas', 'r-salon', null, 15, false],
      ['Regar las plantas', null, 'Terraza', 3, false],
      // Sin «cada…»: la de la plantilla parecida (nevera, cada 30 días).
      ['Limpiar la nevera', 'r-salon', null, 30, true],
    ]);
    expect(roomTypeFor('Terraza')).toBe('terraza');
    expect(roomTypeFor('Trastero')).toBe('otra');
  });

  it('lee el CSV que exporta Hogarín', () => {
    const csv = exportCsv({
      rooms: [{ id: 'r1', name: 'Baño' }],
      tasks: [
        {
          id: 't1',
          room_id: 'r1',
          title: 'Limpiar el baño',
          frequency_days: 7,
          est_minutes: 25,
          note: 'Con lejía',
        },
      ],
    });
    const { items } = parseTaskCsv(csv, TODAY, ROOMS, 'r-salon');
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      title: 'Limpiar el baño',
      roomId: 'r-bano',
      frequencyDays: 7,
      minutes: 25,
      note: 'Con lejía',
      guessed: false,
    });
  });

  it('lee otro CSV con comas y comillas, o sin cabecera', () => {
    const a = parseTaskCsv('Task,Room,Every\n"Mop, floor",Kitchen,4\n', TODAY, ROOMS, 'r-salon');
    expect(a.items[0]).toMatchObject({ title: 'Mop, floor', newRoom: 'Kitchen', frequencyDays: 4 });
    const b = parseTaskCsv('Aspirar cada 3 días;x\nPlanchar;y\n', TODAY, ROOMS, 'r-salon');
    expect(b.items.map((i) => i.title)).toEqual(['Aspirar', 'Planchar']);
  });

  it('marca las que ya existen', () => {
    const { items } = parseTaskList('Baño: limpiar el baño', TODAY, ROOMS, 'r-salon');
    expect(isDuplicate(items[0], [{ title: 'Limpiar baño', roomId: 'r-bano' }])).toBe(true);
    expect(isDuplicate(items[0], [{ title: 'Limpiar baño', roomId: 'r-cocina' }])).toBe(false);
  });
});
