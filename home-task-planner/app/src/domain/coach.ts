/**
 * Hogarín anima (espec. HU14.10): un mensaje en Hoy según cómo va el día. Reglas y textos en
 * la app, sin conexión. Un mensaje como mucho, que cambia de forma de un día a otro; nunca
 * culpabiliza («¿Empezamos?» mejor que «Vas tarde»).
 *
 * Menos a menudo (0.103): el saludo, un día de cada tres; lo de las vencidas, un día de cada
 * dos; un «¿Sabías que…?», un día de cada diez. Al cerrarlo, calla tres días.
 */
import { diffDays, type ISODate } from './dates';
import type { Expression } from '../ui/Mascot';

export type CoachAction = { label: string; taskId?: string; route?: string };
export type CoachMessage = { expression: Expression; text: string; action?: CoachAction };

export type CoachInput = {
  name: string;
  today: ISODate;
  /** Hora local (0-23). */
  hour: number;
  /** Lo mío pendiente hoy (vencidas incluidas). */
  pending: number;
  pendingMinutes: number;
  /** Vencidas de días atrás, con sus minutos. */
  overdue: { id: string; title: string; estMinutes: number }[];
  /** Hechas hoy en el hogar. */
  doneToday: number;
  vacation: boolean;
  /** Para los «¿Sabías que…?»: si ya se usan. */
  usesSteps: boolean;
  usesRoutines: boolean;
};

const dayNumber = (today: ISODate) => Math.abs(diffDays('2026-01-01', today));

/** Cada cuántos días sale cada clase de mensaje (y en qué día del ciclo). */
export const COACH_EVERY = { greeting: 3, overdue: 2, tip: 10, tipDay: 3 } as const;
/** Días que calla Hogarín después de cerrar su mensaje. */
export const COACH_QUIET_DAYS = 3;

/** Varía el texto entre los días en que sale (mismo día, mismo mensaje; sin azar). */
function pick<T>(list: T[], today: ISODate): T {
  return list[Math.floor(dayNumber(today) / COACH_EVERY.greeting) % list.length];
}

const minutes = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);
const tasks = (n: number) => (n === 1 ? '1 tarea' : `${n} tareas`);

export function coachMessage(c: CoachInput): CoachMessage | null {
  if (c.vacation || c.pending === 0) return null;

  const n = dayNumber(c.today);
  if (c.overdue.length >= 3 && n % COACH_EVERY.overdue === 0) {
    const shortest = [...c.overdue].sort((a, b) => a.estMinutes - b.estMinutes)[0];
    return {
      expression: 'worried',
      text: `Hay ${c.overdue.length} pendientes de días atrás. ¿Empezamos por la más corta (${minutes(shortest.estMinutes)})?`,
      action: { label: `Ver «${shortest.title}»`, taskId: shortest.id },
    };
  }

  // Un día de cada diez, una función que aún no se usa.
  if (n % COACH_EVERY.tip === COACH_EVERY.tipDay) {
    if (!c.usesSteps) {
      return {
        expression: 'thinking',
        text: '¿Sabías que una tarea puede tener pasos? «Limpiar el baño»: espejo, lavabo, váter… Se añaden al editarla, en «+ Añadir pasos».',
        action: { label: 'Cómo se hace', route: '/ayuda?q=pasos' },
      };
    }
    if (!c.usesRoutines) {
      return {
        expression: 'thinking',
        text: '¿Sabías que puedes juntar tareas que haces seguidas en una rutina, con un solo aviso?',
        action: { label: 'Ver Rutinas', route: '/rutinas' },
      };
    }
    return {
      expression: 'thinking',
      text: '¿Sabías que en Casa, bajo «Toda la casa», tienes la limpieza a fondo, Mantenimiento e ideas para tu casa? Si algo está pendiente, la fila lo avisa.',
      action: { label: 'Ver Casa', route: '/habitaciones' },
    };
  }

  if (n % COACH_EVERY.greeting !== 0) return null;

  const left = `${tasks(c.pending)}, unos ${minutes(c.pendingMinutes)}`;
  if (c.doneToday > 0) {
    return {
      expression: 'wink',
      text: pick(
        [
          `¡Vas bien, ${c.name}! Quedan ${left}.`,
          `¡Una menos! Quedan ${left}.`,
          `Buen ritmo. Te quedan ${left}.`,
        ],
        c.today,
      ),
    };
  }
  const hello =
    c.hour < 6 || c.hour >= 21 ? 'Buenas noches' : c.hour < 14 ? 'Buenos días' : 'Buenas tardes';
  return {
    expression: 'happy',
    text: pick(
      [
        `¡${hello}, ${c.name}! Hoy te tocan ${left}.`,
        `¡${hello}, ${c.name}! Hoy son ${left}. ¿Empezamos?`,
        `¡${hello}! Para hoy: ${left}. Poco a poco.`,
      ],
      c.today,
    ),
  };
}

/** Clave local: el día en que se cerró el mensaje (vale la fecha). */
export const COACH_HIDDEN_KEY = 'coach.oculto';

/** ¿Sigue callado? Los tres días siguientes a cerrarlo (el mismo día incluido). */
export function coachQuiet(closedOn: string | null, today: ISODate): boolean {
  if (!closedOn || !/^\d{4}-\d{2}-\d{2}$/.test(closedOn)) return false;
  const d = diffDays(closedOn as ISODate, today);
  return d >= 0 && d < COACH_QUIET_DAYS;
}
