import type { Absence } from '@/domain/absences';
import { addDays, type ISODate } from '@/domain/dates';
import { forecastTasks } from '@/domain/forecast';
import { weekGrid, weekHtml } from '@/domain/printWeek';
import type { TaskView } from '@/db/views';
import { toForecastTask } from '@/ui/calendar/model';

/**
 * Imprimir la semana (0.95, QD2): abre la ventana de imprimir de Android, que también deja
 * guardarla en PDF. Desde hoy, lo previsto; lo de días ya pasados de la semana no sale.
 */
export async function printWeek(input: {
  householdName: string;
  monday: ISODate;
  today: ISODate;
  views: TaskView[];
  people: { id: string; name: string }[];
  absences: Absence[];
}): Promise<void> {
  const { monday, today, views, people } = input;
  const sunday = addDays(monday, 6);
  const from = monday < today ? today : monday;
  const occ =
    from > sunday
      ? []
      : forecastTasks(views.map(toForecastTask), from, sunday, today, {
          absences: input.absences,
          memberIds: people.map((p) => p.id),
        });
  const html = weekHtml({
    householdName: input.householdName,
    monday,
    rows: weekGrid(monday, occ, people, views),
    checkboxes: true,
  });
  const Print = await import('expo-print');
  await Print.printAsync({ html, orientation: Print.Orientation.landscape });
}
