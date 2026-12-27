import { lockChannel, lockContent, parseLockLevel, type NoticeKind } from '@/domain/lockScreen';
import type { PlannedReminder } from '@/domain/reminders';

const mockSchedule = jest.fn(async (_req: unknown) => 'id');
const mockChannels: Record<string, Record<string, unknown>> = {};
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4, LOW: 2 },
  AndroidNotificationVisibility: { SECRET: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date', TIME_INTERVAL: 'timeInterval' },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async (id: string, c: Record<string, unknown>) => {
    mockChannels[id] = c;
  }),
  setNotificationCategoryAsync: jest.fn(async () => undefined),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
  scheduleNotificationAsync: (req: unknown) => mockSchedule(req),
}));
jest.mock('@/lib/log', () => ({ log: { info: jest.fn(), warn: jest.fn() } }));

// eslint-disable-next-line import/first
import { replaceScheduledReminders } from '../schedule';

type Req = {
  content: { title: string; body: string; categoryIdentifier?: string };
  trigger: { channelId: string };
};

const at = new Date(Date.now() + 3_600_000);
const PLAN: PlannedReminder[] = [
  { id: 't', kind: 'task', targetId: 't1', at, title: 'Limpiar el baño', body: 'Toca hoy · Baño' },
  {
    id: 'r',
    kind: 'routine',
    targetId: 'r1',
    at,
    title: 'Rutina de Ana',
    body: '2 tareas: Cama, Platos',
  },
];

describe('avisos con la pantalla bloqueada (0.88, PB1–PB5)', () => {
  beforeEach(() => mockSchedule.mockClear());

  it('por defecto, «Mostrar todo»: los avisos no cambian', async () => {
    expect(parseLockLevel(null)).toBe('all');
    expect(parseLockLevel('otro')).toBe('all');
    await replaceScheduledReminders(PLAN);
    const [task] = mockSchedule.mock.calls.map((c) => c[0] as Req);
    expect(task.content.title).toBe('Limpiar el baño');
    expect(task.content.categoryIdentifier).toBe('tarea');
    expect(task.trigger.channelId).toBe('avisos');
  });

  it('«Sin nombres»: ni tarea, ni habitación, ni personas, y sin botones', async () => {
    await replaceScheduledReminders(PLAN, 'generic');
    const reqs = mockSchedule.mock.calls.map((c) => c[0] as Req);
    expect(reqs[0].content).toMatchObject({
      title: 'Tienes una tarea ahora',
      body: 'Toca para verla.',
    });
    expect(reqs[1].content).toMatchObject({
      title: 'Es la hora de una rutina',
      body: 'Toca para verla.',
    });
    expect(reqs[0].content.categoryIdentifier).toBeUndefined();
    const all = JSON.stringify(reqs.map((r) => [r.content.title, r.content.body]));
    for (const word of ['baño', 'Baño', 'Ana', 'Cama', 'Platos']) expect(all).not.toContain(word);
    expect(reqs[0].trigger.channelId).toBe('avisos');
  });

  it('«No mostrar»: aviso completo, en un canal oculto con el móvil bloqueado', async () => {
    await replaceScheduledReminders(PLAN, 'hidden');
    const [task] = mockSchedule.mock.calls.map((c) => c[0] as Req);
    expect(task.content.title).toBe('Limpiar el baño');
    expect(task.trigger.channelId).toBe('avisos-oculto');
    for (const base of ['avisos', 'peticiones', 'temporizador']) {
      expect(mockChannels[lockChannel(base, 'hidden')]?.lockscreenVisibility).toBe(3);
      expect(mockChannels[base]?.lockscreenVisibility).toBeUndefined();
    }
  });

  it('«Sin nombres» vale para todos los avisos', () => {
    const named = {
      title: 'Luis te pide «Sacar la basura»',
      body: 'Ana · Cocina',
      categoryIdentifier: 'x',
    };
    const kinds: NoticeKind[] = ['task', 'routine', 'request-in', 'request-update'];
    for (const k of kinds) {
      const c = lockContent('generic', k, named);
      expect(`${c.title} ${c.body}`).not.toMatch(/Luis|basura|Ana|Cocina/);
      expect(c.categoryIdentifier).toBeUndefined();
    }
    for (const k of ['group', 'digest', 'weekly'] as NoticeKind[]) {
      const c = lockContent('generic', k, {
        title: '3 tareas para las 18:00',
        body: 'Cama · Platos',
      });
      expect(c.title).toBe('3 tareas para las 18:00');
      expect(c.body).not.toMatch(/Cama|Platos/);
    }
    for (const k of ['timer-running', 'timer-paused', 'timer-done'] as NoticeKind[]) {
      const c = lockContent('generic', k, {
        title: 'Cronometrando · Fregar',
        body: 'Llevas 3:00.',
        categoryIdentifier: 'y',
      });
      expect(c.title).not.toContain('Fregar');
      expect(c.body).toBe('Llevas 3:00.');
      expect(c.categoryIdentifier).toBeUndefined();
    }
    expect(lockContent('hidden', 'task', named)).toEqual(named);
  });
});
