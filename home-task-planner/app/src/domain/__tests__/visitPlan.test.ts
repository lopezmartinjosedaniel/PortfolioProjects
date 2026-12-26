import { visitPlan, type VisitCandidate } from '../visitPlan';

const t = (id: string, over: Partial<VisitCandidate> = {}): VisitCandidate => ({
  id,
  title: id,
  roomId: 'salon',
  due: '2026-12-25',
  estMinutes: 20,
  frequencyDays: 7,
  doneTodayId: null,
  ...over,
});

const roomTypes = new Map([
  ['salon', 'salon'],
  ['cocina', 'cocina'],
  ['dorm', 'dormitorio'],
]);

describe('Visitas en casa', () => {
  it('deja lo rápido para el día de la visita y reparte lo largo en los días anteriores', () => {
    const plan = visitPlan({
      views: [
        t('cristales', { estMinutes: 25 }),
        t('aspirar', { estMinutes: 20 }),
        t('basura', { roomId: 'cocina', estMinutes: 3, frequencyDays: 1 }),
        t('lejos', { due: '2027-01-10' }),
        t('hecha', { doneTodayId: 'c' }),
      ],
      today: '2026-12-24',
      visit: '2026-12-26',
      scope: 'comunes',
      roomTypes,
    });
    expect(plan.map((d) => [d.date, d.items.map((i) => i.task.id)])).toEqual([
      ['2026-12-24', ['cristales']],
      ['2026-12-25', ['aspirar']],
      ['2026-12-26', ['basura']],
    ]);
  });

  it('en zonas comunes deja fuera los dormitorios; con toda la casa entran', () => {
    const views = [t('camas', { roomId: 'dorm' }), t('salon')];
    const base = { views, today: '2026-12-24', visit: '2026-12-24', roomTypes };
    expect(visitPlan({ ...base, scope: 'comunes' })[0].items.map((i) => i.task.id)).toEqual([
      'salon',
    ]);
    const all = visitPlan({ ...base, scope: 'toda' });
    expect(all).toHaveLength(1);
    expect(all[0].items).toHaveLength(2);
  });
});
