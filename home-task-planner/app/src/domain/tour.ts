import type { Expression } from '@/ui/Mascot';

/** Clave local: el tutorial ya se ha visto en este móvil. */
export const TOUR_KEY = 'tour.hoy';

/** Qué parte de Hoy resalta un paso del tutorial. */
export type TourTarget = 'row' | 'fab' | 'tab:rutinas' | 'tab:habitaciones' | 'tab:hogar' | null;

export type TourStep = {
  key: string;
  target: TourTarget;
  title: string;
  body: string;
  expression: Expression;
};

/** Pestañas en el orden de la barra (para saber dónde está cada una). */
export const TAB_ORDER = ['index', 'calendario', 'rutinas', 'habitaciones', 'hogar'] as const;

/**
 * Pasos del tutorial del primer acceso (HU14.4). Los de la tarea solo salen si hay alguna en
 * Hoy; el de invitar, si aún no hay nadie más en el hogar. `joined`: se ha unido a un hogar
 * que ya existía (no lo ha creado).
 */
export function tourSteps(opts: {
  name: string;
  hasRow: boolean;
  alone: boolean;
  joined: boolean;
}): TourStep[] {
  const steps: TourStep[] = [
    {
      key: 'hola',
      target: null,
      title: `¡Hola, ${opts.name}! Soy Hogarín`,
      body: opts.joined
        ? 'Te enseño en un minuto cómo os organizáis las tareas de casa.'
        : 'Ya he preparado tus habitaciones con sus tareas habituales. Te enseño en un minuto cómo funciona.',
      expression: 'happy',
    },
  ];
  if (opts.hasRow) {
    steps.push(
      {
        key: 'tarea',
        target: 'row',
        title: 'Esto es Hoy',
        body: 'Lo que te toca hoy y lo que se ha quedado atrás, lo más urgente primero. La barra de color dice cuánta prisa corre.',
        expression: 'thinking',
      },
      {
        key: 'hecha',
        target: 'row',
        title: 'Hecha, con un toque',
        body: 'Toca el cuadrado o desliza la tarea a la derecha. Si te equivocas, «Deshacer». Tocando el nombre ves la tarea.',
        expression: 'wink',
      },
      {
        key: 'aplazar',
        target: 'row',
        title: '¿Hoy no puedes?',
        body: 'Desliza la tarea a la izquierda para aplazarla. En «⋯» tienes el cronómetro: mide lo que tardas y la estimación se ajusta.',
        expression: 'happy',
      },
    );
  }
  steps.push(
    {
      key: 'nueva',
      target: 'fab',
      title: 'Añadir tareas y atajos',
      body: 'Escribe arriba en «Añadir tarea…», por ejemplo «Regar las plantas cada 3 días». Tócame aquí abajo para el formulario completo («Nueva tarea»), hacer lo urgente, una rutina, cronometrar o preguntarme.',
      expression: 'happy',
    },
    {
      key: 'habitaciones',
      target: 'tab:habitaciones',
      title: 'Cada habitación, de un vistazo',
      body: 'Ves cómo de limpia está cada una y lo que le falta.',
      expression: 'thinking',
    },
    {
      key: 'rutinas',
      target: 'tab:rutinas',
      title: 'Rutinas',
      body: 'Agrupa tareas que haces seguidas (por ejemplo, «Antes de dormir»): un solo aviso y las recorres con el cronómetro.',
      expression: 'happy',
    },
  );
  if (opts.alone) {
    steps.push({
      key: 'invitar',
      target: 'tab:hogar',
      title: 'Mejor entre varios',
      body: 'En Hogar invitas a quien viva contigo. El reparto se hace solo, según lo que lleva cada uno.',
      expression: 'wink',
    });
  }
  steps.push({
    key: 'listo',
    target: null,
    title: '¡Listo!',
    body: 'Si me dices a qué hora te levantas y cuándo estás fuera, aviso en mejores momentos. Tu código de recuperación y este tutorial están en Ajustes, el engranaje de Hogar.',
    expression: 'celebrate',
  });
  return steps;
}

export type Rect = { x: number; y: number; width: number; height: number };

/** Hueco que deja ver el tutorial alrededor de lo resaltado, sin salirse de la pantalla. */
export function padRect(r: Rect, pad: number, screen: { width: number; height: number }): Rect {
  const x = Math.max(0, r.x - pad);
  const y = Math.max(0, r.y - pad);
  return {
    x,
    y,
    width: Math.min(screen.width, r.x + r.width + pad) - x,
    height: Math.min(screen.height, r.y + r.height + pad) - y,
  };
}

/** Alto de la barra de pestañas sin el margen de los gestos del sistema. */
export const TAB_BAR_HEIGHT = 56;

/** Rectángulo de una pestaña de la barra, sabiendo dónde empieza la barra y el ancho. */
export function tabRect(tab: (typeof TAB_ORDER)[number], barTop: number, width: number): Rect {
  const w = width / TAB_ORDER.length;
  return { x: TAB_ORDER.indexOf(tab) * w, y: barTop, width: w, height: TAB_BAR_HEIGHT };
}
