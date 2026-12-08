import { isNull } from 'drizzle-orm';

import { onVacation } from '@/domain/absences';
import type { ISODate } from '@/domain/dates';

import { loadAbsences } from './personalRepo';
import { doneOnQuery, lastDoneQuery, roomsQuery, tasksQuery } from './queries';
import { getMe } from './repo';
import { members } from './schema';
import type { Db } from './types';
import { buildTaskViews, splitByAssignee, todayLists } from './views';

export type WidgetItem = { id: string; title: string; roomName: string; overdueDays: number };

export type WidgetData =
  | { kind: 'no-home' }
  | {
      kind: 'ready';
      /** Pendientes mías (y conjuntas o sin nadie), las vencidas primero. */
      pending: WidgetItem[];
      doneToday: number;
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
  return {
    kind: 'ready',
    pending: (vacation ? [] : [...mine(lists.overdue), ...mine(lists.today)]).map((v) => ({
      id: v.id,
      title: v.title,
      roomName: v.roomName,
      overdueDays: v.overdueDays,
    })),
    doneToday: lists.done.length,
    vacation,
  };
}
