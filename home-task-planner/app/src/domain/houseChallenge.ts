import { addDays, type ISODate } from './dates';

/**
 * Reto del hogar (0.107, lienzo de UX 52.1, GM3 B): uno a la vez, elegido por cualquiera del
 * hogar de un catálogo corto. Cuenta lo que hace cualquiera, sin nombres. Se guarda en
 * household_settings.house_challenge como {"id","start"}; lo demás se calcula en cada móvil.
 */
export type HouseChallengeId = 'casa' | 'temporada' | 'puesta';

export type HouseChallengeDef = {
  id: HouseChallengeId;
  title: string;
  /** Texto de la meta con su número. */
  goal: (target: number) => string;
  days: number;
  icon: 'home-outline' | 'leaf-outline' | 'construct-outline';
};

export const HOUSE_CHALLENGES: HouseChallengeDef[] = [
  {
    id: 'casa',
    title: 'Toda la casa en una semana',
    goal: (n) => `Algo hecho en cada una de las ${n} habitaciones`,
    days: 7,
    icon: 'home-outline',
  },
  {
    id: 'temporada',
    title: 'Cambio de temporada',
    goal: (n) => `${n} tareas de las de cada mes o más`,
    days: 14,
    icon: 'leaf-outline',
  },
  {
    id: 'puesta',
    title: 'Puesta a punto',
    goal: (n) => (n === 1 ? 'La revisión de mantenimiento' : `${n} revisiones de mantenimiento`),
    days: 14,
    icon: 'construct-outline',
  },
];

export type HouseChallengeSetting = { id: HouseChallengeId; start: ISODate };

export type ChallengeTask = {
  id: string;
  roomId: string;
  frequencyDays: number;
  oneOff: boolean;
  wholeHouse: boolean;
  applianceId: string | null;
};

const isDay = (v: unknown): v is ISODate => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

export function parseHouseChallenge(raw: string | null | undefined): HouseChallengeSetting | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as { id?: unknown; start?: unknown };
    const def = HOUSE_CHALLENGES.find((d) => d.id === v?.id);
    return def && isDay(v.start) ? { id: def.id, start: v.start } : null;
  } catch {
    return null;
  }
}

export function houseChallengeValue(setting: HouseChallengeSetting | null): string | null {
  return setting ? JSON.stringify({ id: setting.id, start: setting.start }) : null;
}

/** Tareas que cuentan para cada reto. */
function relevant(id: HouseChallengeId, tasks: ChallengeTask[]): ChallengeTask[] {
  const recurring = tasks.filter((t) => !t.oneOff);
  if (id === 'casa') return recurring.filter((t) => !t.wholeHouse);
  if (id === 'temporada') return recurring.filter((t) => t.frequencyDays >= 28);
  return tasks.filter((t) => t.applianceId);
}

/** Meta de cada reto según la casa. 0 = no se puede elegir (p. ej. sin aparatos). */
export function challengeTarget(id: HouseChallengeId, tasks: ChallengeTask[]): number {
  const list = relevant(id, tasks);
  if (id === 'casa') {
    const rooms = new Set(list.map((t) => t.roomId)).size;
    return rooms >= 2 ? rooms : 0;
  }
  if (id === 'temporada') return list.length >= 3 ? Math.min(8, list.length) : 0;
  return Math.min(6, list.length);
}

export type HouseChallengeState = {
  def: HouseChallengeDef;
  start: ISODate;
  end: ISODate;
  value: number;
  target: number;
  done: boolean;
  /** Se acabó el plazo sin llegar (no pasa nada: se puede elegir otro). */
  expired: boolean;
  daysLeft: number;
  /** Para el trofeo: una vez por reto. */
  unlockId: string;
};

export function evaluateHouseChallenge(
  setting: HouseChallengeSetting,
  tasks: ChallengeTask[],
  records: { taskId: string; doneOn: ISODate }[],
  today: ISODate,
): HouseChallengeState | null {
  const def = HOUSE_CHALLENGES.find((d) => d.id === setting.id);
  if (!def) return null;
  const end = addDays(setting.start, def.days - 1);
  const list = relevant(def.id, tasks);
  const byId = new Map(list.map((t) => [t.id, t]));
  const inWindow = records.filter(
    (r) => r.doneOn >= setting.start && r.doneOn <= end && byId.has(r.taskId),
  );
  const target = Math.max(1, challengeTarget(def.id, tasks));
  const value =
    def.id === 'casa'
      ? new Set(inWindow.map((r) => byId.get(r.taskId)!.roomId)).size
      : new Set(inWindow.map((r) => r.taskId)).size;
  const done = value >= target;
  let daysLeft = 0;
  for (let d = today; d <= end; d = addDays(d, 1)) daysLeft++;
  return {
    def,
    start: setting.start,
    end,
    value: Math.min(value, target),
    target,
    done,
    expired: !done && today > end,
    daysLeft,
    unlockId: `hogar:${def.id}@${setting.start}`,
  };
}
