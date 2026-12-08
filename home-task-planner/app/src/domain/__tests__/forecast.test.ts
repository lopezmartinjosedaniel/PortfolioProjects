import { forecastMinutes, forecastTasks, routinesOn, type ForecastTask } from '../forecast';
import { ALL_DAYS, WEEKEND_MASK } from '../time';

const TODAY = '2026-12-08';

const task = (patch: Partial<ForecastTask>): ForecastTask => ({
  id: 't',
  due: TODAY,
  frequencyDays: 7,
  estMinutes: 20,
  mode: 'rotating',
  fixedMemberId: null,
  assignedMemberId: 'ana',
  pinnedDate: null,
  pinnedMinutes: null,
  ...patch,
});

describe('previsión', () => {
  it('repite cada tarea según su frecuencia y lo vencido sale hoy', () => {
    const occ = forecastTasks(
      [task({ due: '2026-12-05', frequencyDays: 3 })],
      TODAY,
      '2026-12-14',
      TODAY,
    );
    expect(occ.map((o) => o.date)).toEqual(['2026-12-08', '2026-12-11', '2026-12-14']);
    expect(occ[0]).toMatchObject({ overdue: true, first: true });
    expect(occ[1]).toMatchObject({ overdue: false, first: false });
  });

  it('no muestra previsión en días pasados', () => {
    const occ = forecastTasks([task({ frequencyDays: 1 })], '2026-12-01', '2026-12-09', TODAY);
    expect(occ.map((o) => o.date)).toEqual(['2026-12-08', '2026-12-09']);
  });

  it('la planificada lleva chincheta y su hora; las siguientes no', () => {
    const occ = forecastTasks(
      [task({ due: '2026-12-10', pinnedDate: '2026-12-10', pinnedMinutes: 600, frequencyDays: 2 })],
      TODAY,
      '2026-12-12',
      TODAY,
    );
    expect(occ[0]).toMatchObject({ date: '2026-12-10', pinned: true, timeMinutes: 600 });
    expect(occ[1]).toMatchObject({ date: '2026-12-12', pinned: false, timeMinutes: null });
  });

  it('la primera vez es del responsable; después, rotación salvo fijas y conjuntas', () => {
    const occ = forecastTasks(
      [
        task({ id: 'r', frequencyDays: 1 }),
        task({
          id: 'f',
          frequencyDays: 1,
          mode: 'fixed',
          fixedMemberId: 'luis',
          assignedMemberId: 'luis',
        }),
        task({ id: 'j', frequencyDays: 1, mode: 'joint', assignedMemberId: null }),
      ],
      TODAY,
      '2026-12-09',
      TODAY,
    );
    const who = (id: string, date: string) =>
      occ.find((o) => o.taskId === id && o.date === date)!.who;
    expect(who('r', TODAY)).toEqual({ kind: 'member', memberId: 'ana' });
    expect(who('r', '2026-12-09')).toEqual({ kind: 'rotation' });
    expect(who('f', '2026-12-09')).toEqual({ kind: 'member', memberId: 'luis' });
    expect(who('j', '2026-12-09')).toEqual({ kind: 'joint' });
  });

  it('suma los minutos previstos; las conjuntas para cada uno', () => {
    const occ = forecastTasks(
      [
        task({ id: 'a', estMinutes: 10 }),
        task({ id: 'j', estMinutes: 30, mode: 'joint', assignedMemberId: null }),
      ],
      TODAY,
      TODAY,
      TODAY,
    );
    const m = forecastMinutes(occ, ['ana', 'luis']);
    expect(m.perMember.get('ana')).toBe(40);
    expect(m.perMember.get('luis')).toBe(30);
    expect(m).toMatchObject({ joint: 30, rotation: 0, total: 40 });
  });

  it('rutinas del día por hora', () => {
    const routines = [
      { id: 'noche', timeMinutes: 21 * 60, daysMask: ALL_DAYS, enabled: true },
      { id: 'finde', timeMinutes: 600, daysMask: WEEKEND_MASK, enabled: true },
      { id: 'mañana', timeMinutes: 480, daysMask: ALL_DAYS, enabled: true },
      { id: 'apagada', timeMinutes: 480, daysMask: ALL_DAYS, enabled: false },
    ];
    expect(routinesOn(routines, TODAY).map((r) => r.id)).toEqual(['mañana', 'noche']);
    expect(routinesOn(routines, '2026-12-12').map((r) => r.id)).toEqual([
      'mañana',
      'finde',
      'noche',
    ]);
  });
});
