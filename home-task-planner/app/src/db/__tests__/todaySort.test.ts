import {
  filterByPerson,
  groupToday,
  parseCollapsed,
  parseTodayPerson,
  parseTodaySort,
  postponedTasks,
  todayPersonValue,
  toggleCollapsed,
  toggleDayCollapsed,
} from '../todaySort';
import type { TaskView } from '../views';

const t = (id: string, over: Partial<TaskView>): TaskView =>
  ({
    id,
    title: id,
    roomId: 'r1',
    roomName: 'Cocina',
    estMinutes: 10,
    intensity: 2,
    ...over,
  }) as TaskView;

const overdue = [t('a', { roomId: 'r2', roomName: 'Baño', estMinutes: 45, intensity: 3 })];
const today = [
  t('b', { estMinutes: 5, intensity: 1 }),
  t('c', { roomId: 'r2', roomName: 'Baño', estMinutes: 25, intensity: 2 }),
];

describe('ordenar Hoy', () => {
  it('por momento del día: mañana, tarde, noche y «cuando sea», con el momento actual', () => {
    const base = { dayPart: null, pinnedDate: null, pinnedMinutes: null, due: '2026-12-20' };
    const g = groupToday(
      [t('v', { ...base, dayPart: 'night' })],
      [
        t('m', { ...base, dayPart: 'morning' }),
        t('x', base),
        t('n', { ...base, dayPart: 'night' }),
        // Sin momento pero planificada a las 17:30 de hoy: va a la tarde.
        t('p', { ...base, pinnedDate: '2026-12-20', pinnedMinutes: 17 * 60 + 30 }),
      ],
      'dayPart',
      [],
      15 * 60,
    );
    expect(g.map((x) => [x.title, x.items.map((i) => i.id)])).toEqual([
      ['Mañana', ['m']],
      ['Tarde · ahora', ['p']],
      ['Noche', ['v', 'n']],
      ['Cuando sea', ['x']],
    ]);
    expect(parseTodaySort('dayPart')).toBe('dayPart');
  });

  it('por estado: vencidas y para hoy', () => {
    const g = groupToday(overdue, today, 'status');
    expect(g.map((x) => [x.title, x.items.map((i) => i.id)])).toEqual([
      ['Vencidas', ['a']],
      ['Para hoy', ['b', 'c']],
    ]);
    expect(groupToday([], today, 'status').map((x) => x.key)).toEqual(['today']);
  });

  it('por habitación, en el orden de Habitaciones y con las vencidas delante', () => {
    const g = groupToday(overdue, today, 'room', ['r1', 'r2']);
    expect(g.map((x) => [x.title, x.items.map((i) => i.id)])).toEqual([
      ['Cocina', ['b']],
      ['Baño', ['a', 'c']],
    ]);
  });

  it('por tiempo y por esfuerzo, de menos a más', () => {
    expect(groupToday(overdue, today, 'time')[0].items.map((i) => i.id)).toEqual(['b', 'c', 'a']);
    expect(groupToday(overdue, today, 'effort')[0].items.map((i) => i.id)).toEqual(['b', 'c', 'a']);
    expect(groupToday([], [], 'time')).toEqual([]);
  });

  it('más cortas y más ligeras dan listas distintas cuando el tiempo no va con el esfuerzo', () => {
    const planchar = t('planchar', { estMinutes: 45, intensity: 1 });
    const bano = t('bano', { estMinutes: 30, intensity: 3 });
    const basura = t('basura', { estMinutes: 5, intensity: 1 });
    const list = [planchar, bano, basura];
    expect(groupToday([], list, 'time')[0].items.map((i) => i.id)).toEqual([
      'basura',
      'bano',
      'planchar',
    ]);
    expect(groupToday([], list, 'effort')[0].items.map((i) => i.id)).toEqual([
      'basura',
      'planchar',
      'bano',
    ]);
  });

  it('más largas y más intensas primero (0.90), de más a menos', () => {
    const planchar = t('planchar', { estMinutes: 45, intensity: 1 });
    const bano = t('bano', { estMinutes: 30, intensity: 3 });
    const basura = t('basura', { estMinutes: 5, intensity: 1 });
    const list = [basura, bano, planchar];
    expect(groupToday([], list, 'longest')[0].items.map((i) => i.id)).toEqual([
      'planchar',
      'bano',
      'basura',
    ]);
    expect(groupToday([], list, 'hardest')[0].items.map((i) => i.id)).toEqual([
      'bano',
      'planchar',
      'basura',
    ]);
  });

  it('por tipo (0.90): un grupo por tipo en su orden y «Sin tipo» al final', () => {
    const g = groupToday(
      [t('v', { category: 'ropa' })],
      [t('x', { category: null }), t('c', { category: 'cocina' }), t('r', { category: 'ropa' })],
      'category',
    );
    expect(g.map((x) => [x.title, x.items.map((i) => i.id)])).toEqual([
      ['🍳 Cocina', ['c']],
      ['👕 Ropa', ['v', 'r']],
      ['Sin tipo', ['x']],
    ]);
    expect(parseTodaySort('category')).toBe('category');
  });

  it('lee y guarda los ajustes', () => {
    expect(parseTodaySort(null)).toBe('status');
    expect(parseTodaySort('room')).toBe('room');
    expect(parseTodaySort('raro')).toBe('status');
    expect(toggleCollapsed(null, 'done')).toBe('done');
    expect(parseCollapsed(toggleCollapsed('done', 'overdue'))).toEqual(
      new Set(['done', 'overdue']),
    );
    expect(toggleCollapsed('done', 'done')).toBeNull();
  });
});

describe('filtrar Hoy por persona', () => {
  const ana = t('ana', { assignedMemberId: 'A', mode: 'rotating' } as Partial<TaskView>);
  const luis = t('luis', { assignedMemberId: 'L', mode: 'rotating' } as Partial<TaskView>);
  const juntos = t('juntos', { assignedMemberId: null, mode: 'joint' } as Partial<TaskView>);
  const list = [ana, luis, juntos];
  const ids = (l: TaskView[]) => l.map((x) => x.id);

  it('para mí, todas o de alguien', () => {
    expect(ids(filterByPerson(list, 'me', 'A'))).toEqual(['ana', 'juntos']);
    expect(ids(filterByPerson(list, 'all', 'A'))).toEqual(['ana', 'luis', 'juntos']);
    expect(ids(filterByPerson(list, { memberId: 'L' }, 'A'))).toEqual(['luis', 'juntos']);
    // Hogar de una persona: no se filtra.
    expect(ids(filterByPerson(list, 'me', null))).toEqual(['ana', 'luis', 'juntos']);
  });

  it('guarda el ajuste y vuelve a «Para mí» si la persona ya no está', () => {
    expect(parseTodayPerson(null, ['A'])).toBe('me');
    expect(parseTodayPerson('all', ['A'])).toBe('all');
    expect(parseTodayPerson('L', ['A', 'L'])).toEqual({ memberId: 'L' });
    expect(parseTodayPerson('X', ['A'])).toBe('me');
    expect(todayPersonValue('me')).toBeNull();
    expect(todayPersonValue('all')).toBe('all');
    expect(todayPersonValue({ memberId: 'L' })).toBe('L');
  });
});

describe('aplazadas', () => {
  it('las aplazadas a otro día y sin hacer, de la que vuelve antes a la que vuelve después', () => {
    const views = [
      t('lejos', { postponedUntil: '2026-12-20', doneTodayId: null }),
      t('manana', { postponedUntil: '2026-12-17', doneTodayId: null }),
      t('hoy', { postponedUntil: '2026-12-16', doneTodayId: null }),
      t('sin', { postponedUntil: null, doneTodayId: null }),
      t('hecha', { postponedUntil: '2026-12-18', doneTodayId: 'c1' }),
    ];
    expect(postponedTasks(views, '2026-12-16').map((v) => v.id)).toEqual(['manana', 'lejos']);
  });
});

describe('días plegables de Aplazadas', () => {
  it('pliega y abre un día sin tocar las secciones', () => {
    const v = toggleDayCollapsed('done', '2027-01-05', '2027-01-02');
    expect(parseCollapsed(v)).toEqual(new Set(['done', 'pday:2027-01-05']));
    expect(toggleDayCollapsed(v, '2027-01-05', '2027-01-02')).toBe('done');
  });

  it('olvida los días que ya pasaron', () => {
    const v = toggleDayCollapsed(
      'pday:2027-01-01,pday:2027-01-02,pday:2027-01-09',
      '2027-01-16',
      '2027-01-02',
    );
    expect(parseCollapsed(v)).toEqual(new Set(['pday:2027-01-09', 'pday:2027-01-16']));
  });
});
