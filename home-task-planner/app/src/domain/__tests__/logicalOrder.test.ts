import {
  activePairs,
  MAX_ORDER_ENTRIES,
  orderLogically,
  orderPairs,
  orderTag,
  parseTaskOrder,
  taskOrderValue,
  type OrderTask,
  type TaskOrderSettings,
} from '../logicalOrder';

/** Orden lógico de las tareas (0.105, lienzo de UX 49.1, DL1–DL5 A). */
const t = (id: string, title: string, roomId = 'salon', extra: Partial<OrderTask> = {}) => ({
  id,
  title,
  roomId,
  wholeHouse: false,
  ...extra,
});
const NONE: TaskOrderSettings = { off: [], own: [] };
const keys = (tasks: OrderTask[], s = NONE) =>
  activePairs(tasks, s).map((p) => `${p.before}>${p.after}`);

describe('órdenes incluidos', () => {
  it('de arriba abajo y de seco a mojado en la misma habitación', () => {
    const tasks = [
      t('fregar', 'Fregar el suelo'),
      t('aspirar', 'Aspirar el salón'),
      t('polvo', 'Quitar el polvo'),
      t('recoger', 'Recoger el salón'),
    ];
    expect(keys(tasks).sort()).toEqual(
      [
        'recoger>polvo',
        'recoger>aspirar',
        'recoger>fregar',
        'polvo>aspirar',
        'polvo>fregar',
        'aspirar>fregar',
      ].sort(),
    );
  });

  it('sin tildes ni mayúsculas, y la fregona o barrer cuentan', () => {
    expect(keys([t('a', 'BARRER'), t('b', 'Pasar la fregona')])).toEqual(['a>b']);
    expect(keys([t('a', 'Hacer la cama', 'dorm'), t('b', 'Aspirar', 'dorm')])).toEqual(['a>b']);
    expect(keys([t('a', 'Cambiar las sábanas', 'dorm'), t('b', 'Aspirar', 'dorm')])).toEqual([
      'a>b',
    ]);
  });

  it('cocina y baño', () => {
    expect(
      keys([
        t('p', 'Fregar los platos', 'cocina'),
        t('e', 'Limpiar la encimera', 'cocina'),
        t('s', 'Fregar el suelo', 'cocina'),
      ]).sort(),
    ).toEqual(['e>s', 'p>e', 'p>s'].sort());
    expect(
      keys([t('e', 'Limpiar el espejo', 'bano'), t('s', 'Fregar el suelo del baño', 'bano')]),
    ).toEqual(['e>s']);
  });

  it('en habitaciones distintas no, salvo con una de toda la casa o la ropa', () => {
    expect(
      keys([t('a', 'Aspirar el salón', 'salon'), t('b', 'Fregar el suelo', 'cocina')]),
    ).toEqual([]);
    expect(
      keys([
        t('a', 'Quitar el polvo', 'x', { wholeHouse: true }),
        t('b', 'Aspirar el salón', 'salon'),
      ]),
    ).toEqual(['a>b']);
    expect(
      keys([
        t('l', 'Poner una lavadora', 'galeria'),
        t('t', 'Tender y recoger la ropa', 'terraza'),
        t('p', 'Planchar', 'dorm'),
      ]).sort(),
    ).toEqual(['l>t', 't>p'].sort());
  });

  it('recoger la ropa no es «recoger» antes de limpiar', () => {
    expect(keys([t('r', 'Recoger la ropa'), t('a', 'Aspirar')])).toEqual([]);
  });

  it('lo encadenado ya lo cubre la cadena', () => {
    expect(
      keys([t('a', 'Aspirar el salón'), t('b', 'Fregar el suelo', 'salon', { afterTaskId: 'a' })]),
    ).toEqual([]);
  });

  it('una tarea que encaja en las dos partes de una regla no se ordena consigo misma', () => {
    expect(keys([t('a', 'Aspirar y fregar el suelo'), t('b', 'Barrer')])).toEqual([]);
  });
});

describe('quitados y propios (DL2 A, DL4 A)', () => {
  const tasks = [
    t('a', 'Aspirar el salón'),
    t('f', 'Fregar el suelo'),
    t('r', 'Regar las plantas'),
  ];

  it('un incluido quitado se ve en la ficha pero no cuenta', () => {
    const s = { off: ['a>f'], own: [] };
    expect(orderPairs(tasks, s)).toMatchObject([{ before: 'a', after: 'f', off: true }]);
    expect(activePairs(tasks, s)).toEqual([]);
  });

  it('el propio se añade y gana al incluido del sentido contrario', () => {
    expect(keys(tasks, { off: [], own: [{ before: 'r', after: 'a' }] }).sort()).toEqual(
      ['a>f', 'r>a'].sort(),
    );
    expect(keys(tasks, { off: [], own: [{ before: 'f', after: 'a' }] })).toEqual(['f>a']);
  });

  it('se guarda y se lee, sin entradas raras y con un máximo', () => {
    const own = Array.from({ length: 30 }, (_, i) => ({
      before: `00000000-0000-4000-8000-0000000000${String(i).padStart(2, '0')}`,
      after: `00000000-0000-4000-8000-1000000000${String(i).padStart(2, '0')}`,
    }));
    const off = own.map((o) => `${o.before}>${o.after}`);
    const value = taskOrderValue({ off, own })!;
    // Cabe en un texto del servidor (4000 caracteres como mucho).
    expect(value.length).toBeLessThanOrEqual(4000);
    const back = parseTaskOrder(value);
    expect(back.own).toHaveLength(MAX_ORDER_ENTRIES);
    expect(back.off).toHaveLength(MAX_ORDER_ENTRIES);
    expect(back.own[MAX_ORDER_ENTRIES - 1]).toEqual(own[29]);
    expect(parseTaskOrder('{"off":["x",5,"a>b"],"own":[{"before":"a","after":"a"},{}]}')).toEqual({
      off: ['a>b'],
      own: [],
    });
    expect(parseTaskOrder('no')).toEqual(NONE);
    expect(taskOrderValue(NONE)).toBeNull();
  });
});

describe('Hoy (DL1 A)', () => {
  const pairs = activePairs(
    [t('f', 'Fregar el suelo'), t('a', 'Aspirar el salón'), t('p', 'Quitar el polvo')],
    NONE,
  );
  const item = (id: string, title: string, done = false) => ({
    id,
    title,
    doneTodayId: done ? 'c' : null,
  });

  it('pone delante lo que va antes, sin tocar lo demás', () => {
    const list = [
      item('x', 'Regar'),
      item('f', 'Fregar'),
      item('a', 'Aspirar'),
      item('p', 'Polvo'),
    ];
    expect(orderLogically(list, pairs).map((i) => i.id)).toEqual(['x', 'p', 'a', 'f']);
  });

  it('con órdenes propios contradictorios no se rompe', () => {
    const cyc = activePairs([t('a', 'Uno'), t('b', 'Dos')], {
      off: [],
      own: [
        { before: 'a', after: 'b' },
        { before: 'b', after: 'a' },
      ],
    });
    const out = orderLogically([item('a', 'Uno'), item('b', 'Dos')], cyc);
    expect(out.map((i) => i.id).sort()).toEqual(['a', 'b']);
  });

  it('la línea dice cuál va antes mientras esté pendiente', () => {
    const list = [
      item('f', 'Fregar el suelo'),
      item('a', 'Aspirar el salón'),
      item('p', 'Quitar el polvo', true),
    ];
    expect(orderTag('f', list, pairs)).toEqual({
      kind: 'order',
      text: 'Después de «Aspirar el salón»',
    });
    // Ya aspirado: no dice nada (el polvo está hecho).
    const after = [
      item('f', 'Fregar el suelo'),
      item('a', 'Aspirar el salón', true),
      item('p', 'Quitar el polvo', true),
    ];
    expect(orderTag('f', after, pairs)).toBeNull();
    expect(orderTag('a', list, pairs)).toBeNull();
  });
});
