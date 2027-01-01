import { ACCESSORY_KEY, parseAccessory, wornAccessory, type Accessory } from '@/domain/accessories';
import { unlockedIds } from '@/domain/achievements';
import { isNull } from 'drizzle-orm';

import { onVacation } from '@/domain/absences';
import type { ISODate } from '@/domain/dates';
import { FESTIVE_KEY, festiveCostume, festiveGreeting, type Costume } from '@/domain/festive';
import { readFestiveSettings } from './festiveSettings';
import {
  MASCOT_COLOR_KEY,
  MASCOT_KEY,
  parseMascotColor,
  type Expression,
  type MascotColor,
} from '@/domain/mascot';

import { BRING_SHORTCUT_KEY, isShoppingTask } from '@/domain/shopping';
import { CALM_KEY } from '@/domain/calm';

import { achievementsData } from './achievementsData';
import { getLocal, loadAbsences } from './personalRepo';
import { doneOnQuery, lastDoneQuery, lastSkipQuery, roomsQuery, tasksQuery } from './queries';
import { getMe } from './repo';
import { members } from './schema';
import type { Db } from './types';
import { buildTaskViews, splitByAssignee, todayLists, type TaskView } from './views';

export type WidgetItem = {
  id: string;
  title: string;
  roomName: string;
  overdueDays: number;
  status: 'overdue' | 'pending' | 'done';
  /** Registro de hoy, para deshacer desde el widget. */
  completionId: string | null;
  /** Tarea de compra con el atajo a Bring! activado en este móvil. */
  shopping: boolean;
  /** Tarea de compra: «Hecha» abre la app para apuntar el coste (HU6.8). */
  purchase: boolean;
  /** Encadenada cuya anterior no se ha hecho: «Hecha» abre la app para preguntar (0.82). */
  waiting: boolean;
  /** Modo calma (0.99, QE2): atrasada, pero sin rojo ni «vencida» («toca desde hace…»). */
  calm?: boolean;
};

export type WidgetData =
  | {
      kind: 'no-home';
      mascot: Expression | null;
      costume?: Costume | null;
      color?: MascotColor;
    }
  | {
      kind: 'ready';
      /** Disfraz de fiesta de Hogarín (0.47), si toca y está activado. */
      costume?: Costume | null;
      /** Saludo de la fiesta (0.105, WG1 D), si va disfrazado. */
      greeting?: string | null;
      /** Color de Hogarín elegido en Ajustes (0.74). */
      color?: MascotColor;
      /** Accesorio del armario (0.107, GM2 A), sin disfraz de fiesta. */
      accessory?: Accessory | null;
      /** Cara de Hogarín según cómo va el día (0.38); null si está oculta en Ajustes. */
      mascot: Expression | null;
      /** Pendientes mías (y conjuntas o sin nadie), las vencidas primero. */
      pending: WidgetItem[];
      /** Hechas hoy: no salen como filas, solo se cuentan cuando no queda nada. */
      done: WidgetItem[];
      vacation: boolean;
      /** Widgets «Racha» y «Tiempo de hoy» (0.50). */
      /** Días seguidos con todo lo mío al día (hoy cuenta si ya no queda nada). */
      streak: number;
      /** Minutos de lo que me queda hoy (vencidas incluidas). */
      pendingMinutes: number;
      /** Minutos de lo que he hecho hoy. */
      doneMinutes: number;
    };

/** Frase de Hogarín en el widget «Racha» (0.50), según cómo va el día. */
/** La frase de Hogarín en el widget «Racha»; `short` quita la coletilla (widget estrecho, 0.54). */
export function streakMessage(data: WidgetData, short = false): string {
  if (data.kind === 'no-home') return 'Abre Hogarín para empezar';
  // En estrecho (0.105.3), cada frase cabe en una línea centrada.
  if (data.vacation) return short ? 'De vacaciones' : 'De vacaciones: la racha espera';
  const overdue = data.pending.filter((p) => p.status === 'overdue').length;
  if (data.pending.length === 0) {
    if (data.done.length === 0) return 'Hoy no toca nada';
    return short ? '¡Todo hecho!' : '¡Todo hecho por hoy!';
  }
  if (overdue >= 3) return short ? `${overdue} vencidas` : `Hay ${overdue} vencidas: ¡vamos!`;
  const left = data.pending.length === 1 ? 'Te queda 1 tarea' : `Te quedan ${data.pending.length}`;
  return data.streak > 0 && !short ? `${left} para seguir la racha` : left;
}

/**
 * Cómo está Hogarín en el widget (0.38): dormida de vacaciones, celebrando si ya no queda nada
 * y se hizo algo, preocupada con 3 o más vencidas, guiñando si ya se ha empezado.
 */
export function widgetExpression(
  pending: WidgetItem[],
  done: number,
  vacation: boolean,
): Expression {
  if (vacation) return 'sleepy';
  if (pending.length === 0) return done > 0 ? 'celebrate' : 'happy';
  if (pending.filter((p) => p.status === 'overdue').length >= 3) return 'worried';
  return done > 0 ? 'wink' : 'happy';
}

/** Lo que muestra el widget de Hoy: lo mismo que la pantalla Hoy, sin lo de los demás. */
export function widgetData(db: Db, today: ISODate): WidgetData {
  const me = getMe(db);
  const showMascot = getLocal(db, MASCOT_KEY) !== 'off';
  const festive =
    showMascot && getLocal(db, FESTIVE_KEY) !== 'off' ? readFestiveSettings(db) : null;
  const costume = festive ? festiveCostume(today, festive) : null;
  // Saludo de la fiesta (0.105, WG1 D), solo si Hogarín va disfrazado.
  const greeting = festive && costume ? festiveGreeting(today, festive) : null;
  const color = parseMascotColor(getLocal(db, MASCOT_COLOR_KEY));
  if (!me) return { kind: 'no-home', mascot: showMascot ? 'thinking' : null, costume, color };
  const absences = loadAbsences(db);
  const views = buildTaskViews({
    tasks: tasksQuery(db).all(),
    rooms: roomsQuery(db).all(),
    lastDone: lastDoneQuery(db).all(),
    skips: lastSkipQuery(db).all(),
    doneToday: doneOnQuery(db, today).all(),
    today,
    absences,
  });
  const shared = db.select().from(members).where(isNull(members.deletedAt)).all().length > 1;
  // En vacaciones no se reclama nada (como los avisos): el widget solo lo indica.
  const vacation = onVacation(absences, today) !== null;
  const lists = todayLists(views);
  const mine = (list: typeof views) => splitByAssignee(list, shared ? me.id : null).mine;
  const bring = getLocal(db, BRING_SHORTCUT_KEY) !== 'off';
  // Modo calma (0.99, QE2): lo atrasado sale como pendiente, sin rojo ni «!».
  const calm = getLocal(db, CALM_KEY) === '1';
  const item = (v: TaskView): WidgetItem => ({
    id: v.id,
    title: v.title,
    roomName: v.roomName,
    overdueDays: v.overdueDays,
    status: v.doneTodayId ? 'done' : v.overdueDays > 0 && !calm ? 'overdue' : 'pending',
    ...(calm && v.overdueDays > 0 ? { calm: true } : {}),
    completionId: v.doneTodayId,
    shopping: bring && isShoppingTask(v.title),
    purchase: isShoppingTask(v.title),
    waiting: !!v.afterTaskId && v.waiting && !v.doneTodayId,
  });
  const pendingViews = vacation ? [] : [...mine(lists.overdue), ...mine(lists.today)];
  const pending = pendingViews.map(item);
  const done = lists.done.map(item);
  // Lo hecho hoy por mí (o por todos, si vivo solo).
  const doneMinutes = lists.done
    .filter((v) => !shared || v.doneTodayBy.includes(me.id))
    .reduce((s, v) => s + v.estMinutes, 0);
  // La racha de «al día» hasta ayer; hoy suma cuando ya no queda nada hecho algo.
  const achievements = achievementsData(db, today);
  const runs = achievements.totals.runs.current;
  const accessory =
    showMascot && !costume
      ? wornAccessory(parseAccessory(getLocal(db, ACCESSORY_KEY)), unlockedIds(achievements.list))
      : null;
  const streak = runs + (pending.length === 0 && done.length > 0 && !vacation ? 1 : 0);
  return {
    kind: 'ready',
    mascot: showMascot ? widgetExpression(pending, done.length, vacation) : null,
    costume,
    greeting,
    color,
    accessory,
    pending,
    done,
    vacation,
    streak,
    pendingMinutes: pendingViews.reduce((s, v) => s + v.estMinutes, 0),
    doneMinutes,
  };
}
