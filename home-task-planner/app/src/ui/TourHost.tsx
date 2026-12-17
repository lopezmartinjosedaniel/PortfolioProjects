import { router, usePathname } from 'expo-router';

import type { TourStep } from '@/domain/tour';
import { useMascotOn } from '@/db/hooks';

import { Tour } from './Tour';
import { endTour, measureAnchor, useTourRun } from './tourTargets';

/** Pantalla actual como la escribe el tutorial («/» para Hoy). */
const here = (path: string) => (path === '' || path === '/index' ? '/' : path);

/**
 * Enseña el tutorial encima de las pestañas (0.43): en cada paso abre su pantalla y resalta lo
 * que se explica allí. Al acabar vuelve a Hoy.
 */
export function TourHost() {
  const run = useTourRun();
  const mascot = useMascotOn();
  const path = here(usePathname());
  if (!run) return null;

  const prepare = async (step: TourStep) => {
    const moving = step.route !== path;
    if (moving) router.navigate(step.route);
    return step.target ? measureAnchor(step.target, moving ? 400 : 0) : null;
  };
  const finish = (how: 'done' | 'skipped') => {
    const r = run;
    endTour();
    if (path !== '/') router.navigate('/');
    r.onFinish(how);
  };

  return (
    <Tour
      visible
      steps={run.steps}
      mascot={mascot}
      prepare={prepare}
      onFinish={finish}
      finalAction={run.finalAction}
    />
  );
}
