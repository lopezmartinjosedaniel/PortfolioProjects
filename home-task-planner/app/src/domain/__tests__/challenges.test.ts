import {
  challengesFrom,
  challengeUnlockId,
  evaluateChallenges,
  periodKey,
  pruneSeen,
  type ChallengeInput,
} from '../challenges';

// Miércoles 9 de diciembre de 2026 (la semana empieza el lunes 7).
const TODAY = '2026-12-09';
const tasks = [
  { frequencyDays: 1, estMinutes: 10, roomId: 'cocina' },
  { frequencyDays: 1, estMinutes: 20, roomId: 'cocina' },
  { frequencyDays: 7, estMinutes: 45, roomId: 'baño' },
];

const input = (over: Partial<ChallengeInput>): ChallengeInput => ({
  today: TODAY,
  records: [],
  tasks,
  todayClear: false,
  dayStates: new Map(),
  ...over,
});
const byId = (list: ReturnType<typeof evaluateChallenges>, id: string) =>
  list.find((c) => c.id === id)!;

describe('retos del hogar', () => {
  it('periodos y desde cuándo hay que leer', () => {
    expect(periodKey('dia', TODAY)).toBe(TODAY);
    expect(periodKey('semana', TODAY)).toBe('2026-12-07');
    expect(periodKey('mes', TODAY)).toBe('2026-12');
    expect(challengesFrom(TODAY)).toBe('2026-12-01');
    // Si la semana empezó el mes anterior, se lee desde el lunes.
    expect(challengesFrom('2026-12-02')).toBe('2026-11-30');
  });

  it('las metas se ajustan a las tareas de la casa', () => {
    const list = evaluateChallenges(input({}));
    // ~2,1 tareas y ~36 min al día.
    expect(byId(list, 'dia:ritmo').target).toBe(2);
    expect(byId(list, 'dia:tiempo').target).toBe(30);
    expect(byId(list, 'semana:tareas').target).toBe(12);
    expect(byId(list, 'mes:tareas').target).toBe(51);
    expect(byId(list, 'semana:casa').target).toBe(2);
    expect(list.every((c) => !c.done)).toBe(true);
  });

  it('«Todo hecho» pide nada pendiente y algo hecho hoy', () => {
    const rec = { doneOn: TODAY, minutes: 10, roomId: 'cocina' };
    expect(byId(evaluateChallenges(input({ todayClear: true })), 'dia:limpio').done).toBe(false);
    const list = evaluateChallenges(input({ todayClear: true, records: [rec, rec] }));
    expect(byId(list, 'dia:limpio').done).toBe(true);
    expect(byId(list, 'dia:ritmo').done).toBe(true);
    expect(byId(list, 'dia:tiempo')).toMatchObject({ value: 20, done: false });
  });

  it('semana: cada habitación y días al día sin vencidas', () => {
    const records = [
      { doneOn: '2026-12-07', minutes: 10, roomId: 'cocina' },
      { doneOn: '2026-12-08', minutes: 45, roomId: 'baño' },
      // De la semana anterior: no cuenta para la semana, sí para el mes.
      { doneOn: '2026-12-04', minutes: 30, roomId: 'cocina' },
    ];
    const ok = new Map([
      ['2026-12-07', 'ok' as const],
      ['2026-12-08', 'ok' as const],
    ]);
    const list = evaluateChallenges(input({ records, dayStates: ok }));
    expect(byId(list, 'semana:casa').done).toBe(true);
    expect(byId(list, 'semana:aldia').value).toBe(2);
    expect(byId(list, 'mes:tareas').value).toBe(3);
    const late = new Map([...ok, ['2026-12-06', 'late' as const], ['2026-12-08', 'late' as const]]);
    expect(byId(evaluateChallenges(input({ dayStates: late })), 'semana:aldia').value).toBe(0);
  });

  it('identificadores por periodo y limpieza de los ya pasados', () => {
    const c = byId(evaluateChallenges(input({})), 'semana:casa');
    expect(challengeUnlockId(c)).toBe('semana:casa@2026-12-07');
    expect(
      pruneSeen(
        [
          'dia:ritmo@2026-12-08',
          'dia:ritmo@2026-12-09',
          'semana:casa@2026-12-07',
          'mes:horas@2026-11',
        ],
        TODAY,
      ),
    ).toEqual(['dia:ritmo@2026-12-09', 'semana:casa@2026-12-07']);
  });
});
