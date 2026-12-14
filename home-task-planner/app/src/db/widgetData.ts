import { isNull } from 'drizzle-orm';

import { onVacation } from '@/domain/absences';
import type { ISODate } from '@/domain/dates';

import { BRING_SHORTCUT_KEY, isShoppingTask } from '@/domain/shopping';

import { getLocal, loadAbsences } from './personalRepo';
import { doneOnQuery, lastDoneQuery, roomsQuery, tasksQuery } from './queries';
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
};

export type WidgetData =
  | { kind: 'no-home' }
  | {
      kind: 'ready';
      /** Pendientes mías (y conjuntas o sin nadie), las vencidas primero. */
      pending: WidgetItem[];
      /** Hechas hoy: no salen como filas, solo se cuentan cuando no queda nada. */
      done: WidgetItem[];
      vacation: boolean;
    };

/** Lo que muestra el widget de Hoy: lo mismo que la pantalla Hoy, sin lo de los demás. */
export function widgetData(db: Db, today: ISODate): WidgetData {
  const me = getMe(db);
  if (!me) return { kind: 'no-home' };
  const absences = loadAbsences(db);
  const views = buildTaskViews({
    tasks: tasksQuery(db).all(),
    rooms: roomsQuery(db).all(),
    lastDone: lastDoneQuery(db).all(),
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
  const item = (v: TaskView): WidgetItem => ({
    id: v.id,
    title: v.title,
    roomName: v.roomName,
    overdueDays: v.overdueDays,
    status: v.doneTodayId ? 'done' : v.overdueDays > 0 ? 'overdue' : 'pending',
    completionId: v.doneTodayId,
    shopping: bring && isShoppingTask(v.title),
    purchase: isShoppingTask(v.title),
  });
  return {
    kind: 'ready',
    pending: (vacation ? [] : [...mine(lists.overdue), ...mine(lists.today)]).map(item),
    done: lists.done.map(item),
    vacation,
  };
}
