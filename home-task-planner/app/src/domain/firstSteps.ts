/** «Primeros pasos» (0.69): los cinco pasos y si ya están hechos. */
export type FirstStepKey = 'task' | 'notify' | 'people' | 'routine' | 'widget';

export type FirstStep = { key: FirstStepKey; label: string; help: string; done: boolean };

export function firstSteps(opts: {
  /** Se ha unido a un hogar que ya existía: «Mira el reparto» en vez de «Invita». */
  joined: boolean;
  done: Record<FirstStepKey, boolean>;
  /** En el navegador no hay avisos ni widget (versión web, 0.112). */
  web?: boolean;
}): FirstStep[] {
  const d = opts.done;
  const steps: FirstStep[] = [
    {
      key: 'task',
      label: 'Marca tu primera tarea',
      help: 'Toca el círculo de una de abajo',
      done: d.task,
    },
    {
      key: 'notify',
      label: 'Activa los avisos',
      help: 'Para saber qué toca sin abrir la app',
      done: d.notify,
    },
    opts.joined
      ? {
          key: 'people',
          label: 'Mira el reparto',
          help: 'Lo que lleva cada persona esta semana',
          done: d.people,
        }
      : {
          key: 'people',
          label: 'Invita a quien vive contigo',
          help: 'Con un enlace o un código QR',
          done: d.people,
        },
    {
      key: 'routine',
      label: 'Cuéntanos tu rutina',
      help: 'Horarios y días fuera de casa',
      done: d.routine,
    },
    {
      key: 'widget',
      label: 'Pon el widget',
      help: 'Lo pendiente en la pantalla de inicio',
      done: d.widget,
    },
  ];
  return opts.web ? steps.filter((s) => s.key !== 'notify' && s.key !== 'widget') : steps;
}
