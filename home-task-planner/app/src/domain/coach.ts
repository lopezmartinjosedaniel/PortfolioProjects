/**
 * Hogarín anima (espec. HU14.10): un mensaje en Hoy según cómo va el día. Reglas y textos en
 * la app, sin conexión. Un mensaje como mucho, que cambia de forma de un día a otro; nunca
 * culpabiliza («¿Empezamos?» mejor que «Vas tarde»).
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

/** Varía el texto de un día a otro sin azar (mismo día, mismo mensaje). */
function pick<T>(list: T[], today: ISODate): T {
  const n = Math.abs(diffDays('2026-01-01', today));
  return list[n % list.length];
}

const minutes = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);
const tasks = (n: number) => (n === 1 ? '1 tarea' : `${n} tareas`);

export function coachMessage(c: CoachInput): CoachMessage | null {
  if (c.vacation || c.pending === 0) return null;

  if (c.overdue.length >= 3) {
    const shortest = [...c.overdue].sort((a, b) => a.estMinutes - b.estMinutes)[0];
    return {
      expression: 'worried',
      text: `Hay ${c.overdue.length} pendientes de días atrás. ¿Empezamos por la más corta (${minutes(shortest.estMinutes)})?`,
      action: { label: `Ver «${shortest.title}»`, taskId: shortest.id },
    };
  }

  // Algún día, en vez del saludo, una función que aún no se usa.
  const n = Math.abs(diffDays('2026-01-01', c.today));
  if (n % 4 === 3) {
    if (!c.usesSteps) {
      return {
        expression: 'thinking',
        text: '¿Sabías que una tarea puede tener pasos? «Limpiar el baño»: espejo, lavabo, váter… Se añaden en Editar › Más opciones.',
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
  }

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

/** Clave local: el mensaje se ha cerrado hoy (vale la fecha). */
export const COACH_HIDDEN_KEY = 'coach.oculto';
