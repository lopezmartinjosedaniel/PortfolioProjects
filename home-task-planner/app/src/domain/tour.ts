import type { Expression } from '@/ui/Mascot';

/** Clave local: el tutorial ya se ha visto en este móvil. */
export const TOUR_KEY = 'tour.hoy';

/**
 * Qué resalta un paso del tutorial (0.43): un elemento concreto de una pantalla. Cada pantalla
 * marca los suyos con `useTourAnchor` (src/ui/tourTargets.ts).
 */
export type TourTarget =
  | 'hoy.row'
  | 'hoy.add'
  | 'hoy.fab'
  | 'habitaciones.room'
  | 'calendario.week'
  | 'rutinas.new'
  | 'hogar.people'
  | null;

/** Pantalla a la que lleva cada paso (las pestañas). */
export type TourRoute = '/' | '/calendario' | '/rutinas' | '/habitaciones' | '/hogar';

export type TourStep = {
  key: string;
  /** Pantalla que se abre en este paso. */
  route: TourRoute;
  target: TourTarget;
  title: string;
  body: string;
  expression: Expression;
};

/** Pestañas en el orden de la barra. */
export const TAB_ORDER = ['index', 'calendario', 'rutinas', 'habitaciones', 'hogar'] as const;

/**
 * Pasos del tutorial del primer acceso (HU14.4; 0.43: un caso de uso por paso, cada uno en su
 * pantalla). `rowTitle`: la primera tarea de Hoy, para hablar de ella (sin tareas se saltan los
 * pasos de la fila). `alone`: no hay nadie más (se enseña a invitar; si no, el reparto).
 * `joined`: se ha unido a un hogar que ya existía.
 */
export function tourSteps(opts: {
  name: string;
  rowTitle: string | null;
  alone: boolean;
  joined: boolean;
  /** Tutorial corto (0.69) tras crear o unirse: el resto va en «Primeros pasos». */
  short?: boolean;
}): TourStep[] {
  const steps: TourStep[] = [
    {
      key: 'hola',
      route: '/',
      target: null,
      title: `¡Hola, ${opts.name}! Soy Hogarín`,
      body: opts.joined
        ? 'Te enseño con unos casos del día a día cómo os organizáis. Voy contigo por cada pantalla.'
        : 'Ya he preparado tus habitaciones con sus tareas habituales. Te enseño con unos casos del día a día cómo funciona; voy contigo por cada pantalla.',
      expression: 'happy',
    },
  ];
  if (opts.rowTitle) {
    const t = `«${opts.rowTitle}»`;
    steps.push(
      {
        key: 'hecha',
        route: '/',
        target: 'hoy.row',
        title: `¿Ya has hecho ${t}?`,
        body: 'Toca su cuadrado o desliza la fila a la derecha: queda hecha y se reparte lo siguiente. ¿Te has equivocado? «Deshacer» en el aviso de abajo.',
        expression: 'wink',
      },
      {
        key: 'barra',
        route: '/',
        target: 'hoy.row',
        title: '¿Y la rayita de colores?',
        body: 'Es lo que le falta para tocar: se llena según pasa el tiempo desde la última vez. Verde, va sobrada; ámbar, ha pasado la mitad; naranja, toca pronto o hoy; rojo, vencida.',
        expression: 'thinking',
      },
      {
        key: 'aplazar',
        route: '/',
        target: 'hoy.row',
        title: `¿Hoy no te da tiempo a ${t}?`,
        body: 'Desliza la fila a la izquierda y elige el día. Hasta entonces la tienes en «Aplazadas» y no cuenta como vencida.',
        expression: 'thinking',
      },
    );
  }
  steps.push(
    {
      key: 'nueva',
      route: '/',
      target: 'hoy.add',
      title: 'Se te ocurre algo que hacer',
      body: 'Escríbelo aquí tal cual: «Regar las plantas cada 3 días». Entiendo la habitación y cada cuánto. Si quieres afinar más, «Más opciones».',
      expression: 'happy',
    },
    {
      key: 'atajos',
      route: '/',
      target: 'hoy.fab',
      title: 'Tienes 10 minutos libres',
      body: 'Tócame aquí abajo: te propongo lo urgente, empezar una rutina o cronometrar una tarea. También me puedes preguntar dudas.',
      expression: 'wink',
    },
    {
      key: 'urgente',
      route: '/habitaciones',
      target: 'habitaciones.room',
      title: 'Viene visita y la casa está manga por hombro',
      body: 'Aquí ves cómo va cada habitación hoy. «Lo urgente» te lleva por lo vencido con el cronómetro, y en «Para la casa» tienes la limpieza a fondo, Mantenimiento e ideas. Si viene visita, en Calendario «¿Viene alguien?» reparte lo que falta antes de la fecha.',
      expression: 'worried',
    },
    {
      key: 'calendario',
      route: '/calendario',
      target: 'calendario.week',
      title: '¿Qué toca este fin de semana?',
      body: 'Toca un día para ver lo que toca y lo que ya se hizo. Si os vais de viaje, apunta las vacaciones y nada se queda vencido.',
      expression: 'thinking',
    },
    {
      key: 'rutina',
      route: '/rutinas',
      target: 'rutinas.new',
      title: 'Cada noche haces lo mismo',
      body: 'Crea una rutina «Antes de dormir» con esas tareas: un solo aviso a la hora que digas y las haces seguidas con el cronómetro.',
      expression: 'happy',
    },
    opts.alone
      ? {
          key: 'invitar',
          route: '/hogar',
          target: 'hogar.people',
          title: '¿Vives con alguien más?',
          body: 'Invítale desde aquí con un QR o un enlace (o añádele sin móvil). Las tareas se reparten solas según lo que lleva cada persona.',
          expression: 'wink',
        }
      : {
          key: 'reparto',
          route: '/hogar',
          target: 'hogar.people',
          title: '¿Alguien va más cargado esta semana?',
          body: 'En «Reparto de la semana» ves lo de cada persona. «Recalcular reparto» reparte lo que queda según lo que ya habéis hecho.',
          expression: 'thinking',
        },
    {
      key: 'listo',
      route: '/',
      target: null,
      title: '¡Listo!',
      body: '¿Buscas una tarea? La lupa de arriba. Si me dices a qué hora te levantas y cuándo estás fuera (en Hogar, tocando tu nombre), aviso en mejores momentos. Este tutorial vuelve desde Hogar › Ayuda.',
      expression: 'celebrate',
    },
  );
  if (opts.short) {
    const keep = new Set(['hola', 'hecha', 'nueva', 'listo']);
    return steps
      .filter((st) => keep.has(st.key))
      .map((st) =>
        st.key === 'listo'
          ? {
              ...st,
              body: 'Lo demás, a tu ritmo: arriba en Hoy tienes «Primeros pasos». Este tutorial completo vuelve desde Hogar › Ayuda.',
            }
          : st.key === 'hola'
            ? {
                ...st,
                body: opts.joined
                  ? 'Te enseño lo básico en tres pasos; lo demás, a tu ritmo.'
                  : 'Ya he preparado tus habitaciones con sus tareas. Te enseño lo básico en tres pasos.',
              }
            : st,
      );
  }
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
