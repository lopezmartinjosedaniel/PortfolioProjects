import { planReminders, type ReminderRoutine, type ReminderTask } from '../reminders';
import { addDays } from '../dates';
import { WEEKDAYS_MASK } from '../time';

// Lunes 7 de diciembre de 2026, 08:00 hora local.
const TODAY = '2026-12-07';
const NOW = new Date(2026, 11, 7, 8, 0);

const task = (over: Partial<ReminderTask> & { id: string }): ReminderTask => ({
  title: over.id,
  roomName: 'Cocina',
  due: TODAY,
  timeMinutes: null,
  ...over,
});

const routine = (over: Partial<ReminderRoutine> = {}): ReminderRoutine => ({
  id: 'noche',
  name: 'Rutina de noche',
  timeMinutes: 21 * 60,
  daysMask: WEEKDAYS_MASK,
  enabled: true,
  taskIds: ['platos', 'basura'],
  ...over,
});

const plan = (
  tasks: ReminderTask[],
  routines: ReminderRoutine[] = [],
  def: number | null = 9 * 60,
) => planReminders({ today: TODAY, now: NOW, tasks, routines, defaultMinutes: def, days: 3 });

describe('planReminders', () => {
  it('avisa cada día a la hora por defecto mientras la tarea siga pendiente', () => {
    const out = plan([task({ id: 'aspirar' })]);
    expect(out.map((r) => r.id)).toEqual([
      't:aspirar:2026-12-07',
      't:aspirar:2026-12-08',
      't:aspirar:2026-12-09',
    ]);
    expect(out[0].at).toEqual(new Date(2026, 11, 7, 9, 0));
    expect(out[0].body).toBe('Toca hoy · Cocina');
    expect(out[1].body).toBe('Vencida ayer · Cocina');
    expect(out[2].body).toBe('Vencida hace 2 días · Cocina');
  });

  it('la hora propia de la tarea manda sobre la de por defecto', () => {
    const out = plan([task({ id: 'regar', timeMinutes: 19 * 60 + 30 })]);
    expect(out[0].at).toEqual(new Date(2026, 11, 7, 19, 30));
  });

  it('sin hora propia ni por defecto, no avisa', () => {
    expect(plan([task({ id: 'aspirar' })], [], null)).toEqual([]);
  });

  it('no avisa antes de que toque', () => {
    const out = plan([task({ id: 'sabanas', due: '2026-12-09' })]);
    expect(out.map((r) => r.id)).toEqual(['t:sabanas:2026-12-09']);
  });

  it('no programa horas ya pasadas', () => {
    const out = plan([task({ id: 'cafe', timeMinutes: 7 * 60 })]);
    expect(out[0].id).toBe('t:cafe:2026-12-08');
  });

  it('las tareas de una rutina usan un solo aviso de la rutina', () => {
    const out = plan(
      [task({ id: 'platos' }), task({ id: 'basura' }), task({ id: 'aspirar' })],
      [routine()],
    );
    const today = out.filter((r) => r.at.getDate() === 7);
    expect(today.map((r) => r.id)).toEqual(['t:aspirar:2026-12-07', 'r:noche:2026-12-07']);
    expect(today[1].body).toBe('2 tareas: platos, basura');
    expect(today[1].at).toEqual(new Date(2026, 11, 7, 21, 0));
  });

  it('la rutina solo cuenta las tareas que tocan ese día', () => {
    const out = plan(
      [task({ id: 'platos' }), task({ id: 'basura', due: '2026-12-08' })],
      [routine()],
    );
    const byDay = out.filter((r) => r.kind === 'routine').map((r) => r.body);
    expect(byDay).toEqual([
      '1 tarea: platos',
      '2 tareas: platos, basura',
      '2 tareas: platos, basura',
    ]);
  });

  it('los días sin rutina, sus tareas vuelven a su propio aviso', () => {
    const weekendOnly = routine({ daysMask: 0b1100000 });
    const out = plan([task({ id: 'platos' })], [weekendOnly]);
    expect(out.every((r) => r.kind === 'task')).toBe(true);
  });

  it('una rutina desactivada o sin hora no avisa', () => {
    const tasks = [task({ id: 'platos' })];
    expect(plan(tasks, [routine({ enabled: false })], null)).toEqual([]);
    expect(plan(tasks, [routine({ timeMinutes: null })], null)).toEqual([]);
  });

  it('una rutina sin tareas pendientes no avisa', () => {
    const out = plan([task({ id: 'platos', due: '2026-12-20' })], [routine()]);
    expect(out).toEqual([]);
  });

  it('ordena por hora y respeta el máximo', () => {
    const tasks = Array.from({ length: 30 }, (_, i) => task({ id: `t${i}`, timeMinutes: 600 + i }));
    const out = planReminders({
      today: TODAY,
      now: NOW,
      tasks,
      routines: [],
      defaultMinutes: null,
      days: 7,
      max: 10,
    });
    expect(out).toHaveLength(10);
    expect(out.map((r) => r.id)).toEqual(Array.from({ length: 10 }, (_, i) => `t:t${i}:${TODAY}`));
  });
});

describe('tareas planificadas', () => {
  it('el día fijado avisa a la hora fijada, aunque esté en una rutina', () => {
    const plan = planReminders({
      today: '2026-12-08',
      now: new Date(2026, 11, 8, 7, 0),
      defaultMinutes: 9 * 60,
      tasks: [
        {
          id: 'horno',
          title: 'Horno',
          roomName: 'Cocina',
          due: '2026-12-09',
          timeMinutes: null,
          pinnedMinutes: 18 * 60,
        },
      ],
      routines: [
        {
          id: 'r',
          name: 'Noche',
          timeMinutes: 21 * 60,
          daysMask: 127,
          enabled: true,
          taskIds: ['horno'],
        },
      ],
      days: 2,
    });
    const horno = plan.filter((p) => p.targetId === 'horno');
    expect(horno).toHaveLength(1);
    expect(horno[0].at).toEqual(new Date(2026, 11, 9, 18, 0));
  });
});

describe('planReminders con ausencias y rutina diaria', () => {
  const t0 = {
    id: 'a',
    title: 'Fregar',
    roomName: 'Cocina',
    due: TODAY,
    timeMinutes: null,
  };
  const base = { today: TODAY, now: NOW, tasks: [t0], routines: [], days: 3 };

  it('no avisa los días de vacaciones ni de ausencia propia', () => {
    const tomorrow = addDays(TODAY, 1);
    const plan = planReminders({
      ...base,
      defaultMinutes: 20 * 60,
      memberId: 'yo',
      absences: [
        { memberId: null, startDate: TODAY, endDate: TODAY },
        { memberId: 'yo', startDate: tomorrow, endDate: tomorrow },
        { memberId: 'otra', startDate: addDays(TODAY, 2), endDate: addDays(TODAY, 2) },
      ],
    });
    expect(plan.map((p) => p.id)).toEqual([`t:a:${addDays(TODAY, 2)}`]);
  });

  it('aparta la hora por defecto de las horas fuera, pero no la propia', () => {
    const routine = {
      wakeMinutes: 7 * 60,
      sleepMinutes: 23 * 60,
      awayMask: 127,
      awayFrom: 9 * 60,
      awayTo: 18 * 60,
      teleworkMask: 0,
    };
    const plan = planReminders({ ...base, days: 1, defaultMinutes: 10 * 60, routine });
    expect(plan[0].at.getHours()).toBe(18);
    const own = planReminders({
      ...base,
      days: 1,
      tasks: [{ ...t0, timeMinutes: 10 * 60 + 30 }],
      defaultMinutes: 10 * 60,
      routine,
    });
    expect(own[0].at.getHours()).toBe(10);
  });
});
